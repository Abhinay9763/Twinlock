from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File as FastAPIFile, Form
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel
import os
import io

import models
import database
import security

app = FastAPI(title="TwinLock Cloud API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict this to the NextJS domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

models.Base.metadata.create_all(bind=database.engine)

# Pydantic schemas
class UserCreate(BaseModel):
    username: str
    password: str

class UserLogin(BaseModel):
    username: str
    password: str
    totp_token: str | None = None

STORAGE_DIR = "./storage"
os.makedirs(STORAGE_DIR, exist_ok=True)

from fastapi.security import OAuth2PasswordBearer
import uuid

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(database.get_db)):
    try:
        payload = security.jwt.decode(token, security.SECRET_KEY, algorithms=[security.ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    except security.jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    
    user = db.query(models.User).filter(models.User.username == username).first()
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user

@app.post("/register")
def register(user: UserCreate, db: Session = Depends(database.get_db)):
    db_user = db.query(models.User).filter(models.User.username == user.username).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Username already registered")
    
    hashed_password = security.get_password_hash(user.password)
    totp_secret = security.generate_totp_secret()
    
    new_user = models.User(username=user.username, hashed_password=hashed_password, two_factor_secret=totp_secret)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    totp_uri = security.get_totp_uri(totp_secret, user.username)
    qr_code = security.generate_qr_base64(totp_uri)
    return {"message": "User registered successfully", "qr_code": qr_code, "totp_secret": totp_secret}

@app.post("/login")
def login(user: UserLogin, db: Session = Depends(database.get_db)):
    db_user = db.query(models.User).filter(models.User.username == user.username).first()
    if not db_user or not security.verify_password(user.password, db_user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    
    if not user.totp_token:
        return {"require_2fa": True, "message": "Please provide 2FA token"}
        
    if not security.verify_totp(db_user.two_factor_secret, user.totp_token):
        raise HTTPException(status_code=401, detail="Invalid 2FA token")
        
    access_token = security.create_access_token(data={"sub": db_user.username})
    return {"access_token": access_token, "token_type": "bearer"}

@app.post("/upload")
async def upload_file(file: UploadFile = FastAPIFile(...), current_user: models.User = Depends(get_current_user), db: Session = Depends(database.get_db)):
    # Read file content
    file_content = await file.read()
    
    # Encrypt
    encrypted_data = security.encrypt_file(file_content)
    
    # Save to disk
    file_id = str(uuid.uuid4())
    stored_path = os.path.join(STORAGE_DIR, f"{file_id}.enc")
    with open(stored_path, "wb") as f:
        f.write(encrypted_data)
        
    # Save metadata to DB
    new_file = models.File(filename=file.filename, stored_path=stored_path, owner_id=current_user.id)
    db.add(new_file)
    db.commit()
    db.refresh(new_file)
    
    return {"message": "File uploaded securely", "filename": file.filename, "id": new_file.id}

@app.get("/files")
def list_files(current_user: models.User = Depends(get_current_user), db: Session = Depends(database.get_db)):
    files = db.query(models.File).filter(models.File.owner_id == current_user.id).all()
    return [{"id": f.id, "filename": f.filename, "created_at": f.created_at} for f in files]

@app.get("/download/{file_id}")
def download_file(file_id: int, current_user: models.User = Depends(get_current_user), db: Session = Depends(database.get_db)):
    db_file = db.query(models.File).filter(models.File.id == file_id, models.File.owner_id == current_user.id).first()
    if not db_file:
        raise HTTPException(status_code=404, detail="File not found")
        
    # Read encrypted data
    with open(db_file.stored_path, "rb") as f:
        encrypted_data = f.read()
        
    # Decrypt
    try:
        decrypted_data = security.decrypt_file(encrypted_data)
    except Exception as e:
        raise HTTPException(status_code=500, detail="Failed to decrypt file")
        
    return Response(content=decrypted_data, media_type="application/octet-stream", headers={"Content-Disposition": f'attachment; filename="{db_file.filename}"'})

@app.delete("/files/{file_id}")
def delete_file(file_id: int, current_user: models.User = Depends(get_current_user), db: Session = Depends(database.get_db)):
    db_file = db.query(models.File).filter(models.File.id == file_id, models.File.owner_id == current_user.id).first()
    if not db_file:
        raise HTTPException(status_code=404, detail="File not found")
        
    # Delete from filesystem
    try:
        if os.path.exists(db_file.stored_path):
            os.remove(db_file.stored_path)
    except Exception as e:
        # Log the error but proceed to delete from DB
        pass
        
    # Delete from database
    db.delete(db_file)
    db.commit()
    
    return {"message": "File deleted successfully"}
