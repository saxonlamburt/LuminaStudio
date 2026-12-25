from pathlib import Path
from dex import h,i,align
from native import D,pkg
from struct import pack,unpack_from
import zipfile,io,datetime,hashlib,os
from cryptography.hazmat.primitives.asymmetric import rsa,padding
from cryptography.hazmat.primitives import serialization,hashes
from cryptography import x509
from cryptography.x509.oid import NameOID
def chunk(kind,head,data):return h(kind,len(head)+8)+i(len(head)+len(data)+8)+head+data
def pool(ss):
 body=bytearray();offsets=[]
 for s in ss:
  offsets.append(len(body));body+=h(len(s))+s.encode('utf-16le')+h(0)
 align(body);return chunk(1,i(len(ss),0,0,28+4*len(ss),0),i(*offsets)+body)
def resources():
 names=pool(['mipmap']);keys=pool(['ic_launcher'])
 spec=chunk(0x202,i(1,1),i(0x40000000))
 cfg=i(64)+bytes(60)
 typ=chunk(0x201,i(1,1,20+len(cfg)+4)+cfg,i(0)+h(8,0)+i(0)+h(8,3<<8)+i(0))
 meta=i(0x7f)+pkg.encode('utf-16le').ljust(256,b'\0')+i(288,1,288+len(names),1,0)
 package=chunk(0x200,meta,names+keys+spec+typ)
 return chunk(2,i(1),pool(['res/mipmap/icon.png'])+package)
def manifest():
 attrs={'theme':0x01010000,'label':0x01010001,'icon':0x01010002,'name':0x01010003,'exported':0x01010010,'screenOrientation':0x0101001e,'minSdkVersion':0x0101020c,'versionCode':0x0101021b,'versionName':0x0101021c,'targetSdkVersion':0x01010270,'allowBackup':0x01010280,'required':0x0101028e}
 strings=list(attrs)
 def idx(s):
  if s not in strings:strings.append(s)
  return strings.index(s)
 null=0xffffffff;ns=idx('http://schemas.android.com/apk/res/android');pref=idx('android')
 def elem(k,more):return chunk(k,i(1,null),more)
 data=[elem(0x100,i(pref,ns))]
 def start(tag,**props):
  a=bytearray()
  for n,v in sorted(props.items(),key=lambda x:attrs.get(x[0],0xffffffff)):
   if isinstance(v,str):ty=3;val=idx(v);raw=val
   else:ty,val=v;raw=null
   a+=i(ns if n in attrs else null,idx(n),raw)+h(8,ty*256)+i(val)
  data.append(elem(0x102,i(null,idx(tag))+h(20,20,len(props),0,0,0)+a))
 def end(tag):data.append(elem(0x103,i(null,idx(tag))))
 def single(tag,**attrs):start(tag,**attrs);end(tag)
 start('manifest',package=pkg,versionCode=(16,4),versionName='1.0')
 single('uses-sdk',minSdkVersion=(16,24),targetSdkVersion=(16,34))
 single('uses-permission',name='android.permission.CAMERA')
 for f in ['camera','camera.autofocus']:single('uses-feature',name='android.hardware.'+f,required=(18,0))
 start('application',theme=(1,0x0103022e),label='棱光影室',icon=(1,0x7f010000),allowBackup=(18,0))
 start('activity',name=pkg+'.MainActivity',exported=(18,0xffffffff),screenOrientation=(16,1))
 start('intent-filter');single('action',name='android.intent.action.MAIN');single('category',name='android.intent.category.LAUNCHER')
 for tag in ['intent-filter','activity','application','manifest']:end(tag)
 data.append(elem(0x101,i(pref,ns)))
 return chunk(3,b'',pool(strings)+chunk(0x180,b'',i(*attrs.values()))+b''.join(data))
def unsigned():
 f=io.BytesIO()
 html=Path('index.html').read_text(encoding='utf8')
 with zipfile.ZipFile(f,'w') as z:
  def add(name,data):
   info=zipfile.ZipInfo(name,(2026,12,24,12,0,0))
   info.external_attr=0o100644<<16
   n=(-(f.tell()+30+len(name)))%4
   if n:info.extra=h(0xd935,n+4)+h(4)+bytes(2+n)
   z.writestr(info,data)
  add('AndroidManifest.xml',manifest())
  add('classes.dex',D.build())
  add('resources.arsc',resources())
  add('res/mipmap/icon.png',Path('icon.png').read_bytes())
  add('assets/index.html',html.encode())
  for n in ['js/app.js','js/stickers.js','js/lut-engine.js','css/style.css','icon.png']:add('assets/'+n,Path(n.split('/')[-1]).read_bytes())
 return f.getvalue()
def test_identity():
 # Test builds only. Do not put signing material in the source tree or ZIP.
 base=Path(os.environ.get('LUMINA_KEYS',str(Path.home()/'.lumina')))
 base.mkdir(mode=0o700,parents=True,exist_ok=True)
 keyfile=base/'lumina.key'
 certfile=base/'lumina.crt'
 if keyfile.exists() or certfile.exists():
  key=serialization.load_pem_private_key(keyfile.read_bytes(),password=None)
  cert=x509.load_pem_x509_certificate(certfile.read_bytes())
  if key.public_key().public_numbers()!=cert.public_key().public_numbers():
   raise ValueError('Test certificate does not match the key')
  return key,cert
 key=rsa.generate_private_key(65537,2048)
 name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'Lumina Studio Offline')])
 cert=(x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
       .serial_number(x509.random_serial_number()).not_valid_before(datetime.datetime(2025,1,1,tzinfo=datetime.timezone.utc))
       .not_valid_after(datetime.datetime(2045,1,1,tzinfo=datetime.timezone.utc)).sign(key,hashes.SHA256()))
 with os.fdopen(os.open(keyfile,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),'wb') as f:
  f.write(key.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
 with open(certfile,'xb') as f:
  f.write(cert.public_bytes(serialization.Encoding.PEM))
 return key,cert

def stamp(raw):
 def lp(x):return i(len(x))+x
 def q(n):return pack('<Q',n)
 def sha(x):return hashlib.sha256(x).digest()
 def chunks(part):
  for j in range(0,len(part),1024*1024):yield sha(b'\xa5'+lp(part[j:j+1024*1024]))
 assert raw[-22:-18]==b'PK\x05\x06'
 offset=unpack_from('<I',raw,len(raw)-6)[0]
 seq=[c for part in [raw[:offset],raw[offset:-22],raw[-22:]] for c in chunks(part)]
 digest=sha(b'\x5a'+i(len(seq))+b''.join(seq))
 key,cert=test_identity()
 der=serialization.Encoding.DER
 pk=key.public_key().public_bytes(der,serialization.PublicFormat.SubjectPublicKeyInfo)
 alg=i(0x103)
 signed=lp(lp(alg+lp(digest)))+lp(lp(cert.public_bytes(der)))+lp(b'')
 sig=key.sign(signed,padding.PKCS1v15(),hashes.SHA256())
 data=lp(lp(lp(signed)+lp(lp(alg+lp(sig)))+lp(pk)))
 pair=q(4+len(data))+i(0x7109871a)+data
 size=q(len(pair)+24);block=size+pair+size+b'APK Sig Block 42'
 return raw[:offset]+block+raw[offset:-6]+i(offset+len(block))+raw[-2:]
if __name__=='__main__':
 app=Path('../LuminaStudio-1.0.apk')
 app.write_bytes(stamp(unsigned()))
 print(app.resolve(),app.stat().st_size,hashlib.sha256(app.read_bytes()).hexdigest())
