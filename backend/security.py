import pyotp
import bcrypt
import jwt
import datetime
import os
from cryptography.fernet import Fernet

SECRET_KEY = "supersecretkey_for_jwt_and_maybe_more" # In production, use env var
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

# File Encryption Key (in production, manage this securely, e.g., KMS)
# Let's generate a static one for demo if it doesn't exist, or just use a fixed one
FILE_ENCRYPTION_KEY = b'5o89h2c1jXp8_G1S3s12Z7VwL8H_G9P8s7VwL8H_G9M=' # example 32 url-safe base64
cipher_suite = Fernet(FILE_ENCRYPTION_KEY)

def get_password_hash(password: str) -> str:
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode('utf-8'), salt)
    return hashed.decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))

def generate_totp_secret() -> str:
    return pyotp.random_base32()

import qrcode
import io
import base64

def get_totp_uri(secret: str, username: str) -> str:
    return pyotp.totp.TOTP(secret).provisioning_uri(name=username, issuer_name="TwinLock Cloud")

def generate_qr_base64(uri: str) -> str:
    qr = qrcode.QRCode(version=1, box_size=10, border=4)
    qr.add_data(uri)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{b64}"

def verify_totp(secret: str, token: str) -> bool:
    totp = pyotp.TOTP(secret)
    return totp.verify(token)

def create_access_token(data: dict, expires_delta: datetime.timedelta | None = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.datetime.utcnow() + expires_delta
    else:
        expire = datetime.datetime.utcnow() + datetime.timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def encrypt_file(file_data: bytes) -> bytes:
    return cipher_suite.encrypt(file_data)

def decrypt_file(encrypted_data: bytes) -> bytes:
    return cipher_suite.decrypt(encrypted_data)
