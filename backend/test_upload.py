import urllib.request, json, urllib.parse, pyotp, mimetypes, uuid, os

def test_upload():
    # Register
    username = "test_upload_user_" + uuid.uuid4().hex[:6]
    req1 = urllib.request.Request('http://127.0.0.1:8000/register', 
        data=json.dumps({'username': username, 'password': 'password'}).encode(), 
        headers={'Content-Type': 'application/json'})
    r1 = json.loads(urllib.request.urlopen(req1).read())
    
    # Login
    totp = pyotp.TOTP(r1['totp_secret']).now()
    req2 = urllib.request.Request('http://127.0.0.1:8000/login', 
        data=json.dumps({'username': username, 'password': 'password', 'totp_token': totp}).encode(), 
        headers={'Content-Type': 'application/json'})
    r2 = json.loads(urllib.request.urlopen(req2).read())
    token = r2['access_token']
    
    # Upload
    boundary = uuid.uuid4().hex
    body = f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="test.txt"\r\nContent-Type: text/plain\r\n\r\nHello World\r\n--{boundary}--\r\n'.encode('utf-8')
    req3 = urllib.request.Request('http://127.0.0.1:8000/upload', 
        data=body, 
        headers={'Authorization': f'Bearer {token}', 'Content-Type': f'multipart/form-data; boundary={boundary}'})
    
    try:
        res = urllib.request.urlopen(req3)
        print("UPLOAD SUCCESS:", res.read().decode())
    except urllib.error.HTTPError as e:
        print("UPLOAD ERROR:", e.code, e.read().decode())

test_upload()
