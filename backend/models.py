from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, DateTime
from sqlalchemy.orm import relationship
import datetime
from database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    two_factor_secret = Column(String) # Google Authenticator TOTP secret
    is_active = Column(Boolean, default=True)

    files = relationship("File", back_populates="owner")

class File(Base):
    __tablename__ = "files"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String, index=True)
    stored_path = Column(String) # Path to the encrypted file on disk
    encryption_key = Column(String) # Key used to encrypt this specific file, encrypted itself if needed (but for simplicity we might just use an app-wide key or generate per file)
    owner_id = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    owner = relationship("User", back_populates="files")
