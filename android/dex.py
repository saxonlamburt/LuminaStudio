"""Tiny offline DEX writer for the two classes of this sensor preview."""
from struct import pack
import zlib,hashlib
def h(*v):return pack('<'+'H'*len(v),*v)
def i(*v):return pack('<'+'I'*len(v),*v)
def u(n):
 assert n>=0
 return bytes([n]) if n<128 else bytes([128|(n&127)])+u(n>>7)
def short(t):return 'L' if t[0] in 'L[' else t
def typesig(p):return ''.join(short(t) for t in p)
def slots(ts):return sum(2 if t in ('J','D') else 1 for t in ts)
def align(b):b.extend(bytes(-len(b)%4))
class Dex:
 def __init__(self):
  self.ss=set();self.ts=set();self.fs=set();self.ms=set();self.ps=set();self.cs={};self.code={}
 def string(self,s):self.ss.add(s);return ('S',s)
 def typ(self,t):self.ts.add(t);self.string(t);return ('T',t)
 def field(self,c,n,t):
  self.typ(c);self.typ(t);self.string(n);f=(c,n,t);self.fs.add(f);return ('F',f)
 def method(self,c,n,r,*args):
  self.typ(c); self.string(n);p=(r,)+args;self.string(typesig(p))
  for t in p:self.typ(t)
  self.ps.add(p);m=(c,n,p);self.ms.add(m);return ('M',m)
 def cls(self,c,base,*interfaces):
  self.typ(c);self.typ(base)
  for t in interfaces:self.typ(t)
  self.cs[c]=(base,interfaces)
 def define(self,c,n,ret,*args):
  k=self.method(c,n,ret,*args)[1];self.code[k]=a=Assembler(self,1+slots(args));return a
 def build(self):
  strings=sorted(self.ss,key=lambda s:s.encode('utf-16-be'))
  def index(ls):return {s:j for j,s in enumerate(ls)}
  S=index(strings);T=index(sorted(self.ts,key=S.get));P=index(sorted(self.ps,key=lambda p:tuple(T[x] for x in p)))
  F=index(sorted(self.fs,key=lambda f:(T[f[0]],S[f[1]],T[f[2]])))
  M=index(sorted(self.ms,key=lambda f:(T[f[0]],S[f[1]],P[f[2]])))
  C=sorted(self.cs,key=T.get)
  idx={'S':S,'T':T,'F':F,'M':M}
  si=112;ti=si+4*len(S);pi=ti+4*len(T);fi=pi+12*len(P);mi=fi+8*len(F);ci=mi+8*len(M);start=ci+32*len(C)
  b=bytearray(start);maps=[(0,1,0),(1,len(S),si),(2,len(T),ti),(3,len(P),pi),(4,len(F),fi),(5,len(M),mi),(6,len(C),ci)]
  TL={v for _,v in self.cs.values() if v}|{p[1:] for p in P if len(p)>1}
  maps.append((0x1001,len(TL),len(b)));offset={():0}
  for ts in sorted(TL):
   offset[ts]=len(b);b+=i(len(ts))+h(*(T[t] for t in ts));align(b)
  maps.append((0x2001,len(self.code),len(b)));body={}
  for name in sorted(self.code,key=M.get):
   align(b);body[name]=len(b);b+=self.code[name].encode(idx)
  maps.append((0x2000,len(C),len(b)))
  for j,c in enumerate(C):
   base,interfaces=self.cs[c]
   b[ci+j*32:ci+(j+1)*32]=i(T[c],0x11,T[base],offset[interfaces],0xffffffff,0,len(b),0)
   fields=[n for n in F if n[0]==c]
   direct=[n for n in M if n[0]==c and n[1]=='<init>']
   virtual=[n for n in M if n[0]==c and n[1]!='<init>']
   b+=u(0)+u(len(fields))+u(len(direct))+u(len(virtual))
   prev=0
   for f in fields:
    b+=u(F[f]-prev)+u(1);prev=F[f]
   for names,flags in [(direct,0x10001),(virtual,1)]:
    prev=0
    for n in names:
     b+=u(M[n]-prev)+u(flags)+u(body[n]);prev=M[n]
  maps.append((0x2002,len(S),len(b)))
  for s,j in S.items():
   b[si+4*j:si+4*j+4]=i(len(b));assert '\x00' not in s and all(ord(ch)<65536 for ch in s)
   b+=u(len(s))+s.encode()+b'\x00'
  for t,j in T.items():b[ti+j*4:ti+j*4+4]=i(S[t])
  for p,j in P.items():b[pi+j*12:pi+j*12+12]=i(S[typesig(p)],T[p[0]],offset[p[1:]])
  for (c,n,t),j in F.items():b[fi+8*j:fi+8*j+8]=h(T[c],T[t])+i(S[n])
  for (c,n,p),j in M.items():b[mi+8*j:mi+8*j+8]=h(T[c],P[p])+i(S[n])
  align(b);mo=len(b);maps.append((0x1000,1,mo))
  b+=i(len(maps))+b''.join(h(t,0)+i(count,pos) for t,count,pos in maps)
  b[:8]=b'dex\n035\x00'
  b[32:112]=i(len(b),112,0x12345678,0,0,mo,len(S),si,len(T),ti,len(P),pi,len(F),fi,len(M),mi,len(C),ci,len(b)-start,start)
  b[12:32]=hashlib.sha1(b[32:]).digest();b[8:12]=i(zlib.adler32(b[12:]))
  return b
class Assembler:
 def __init__(self,d,ins):
  self.d=d; self.ins=ins; self.out=0;self.words=[];self.fix=[];self.labels={};self.trap=None
  self.p=16-ins
 def emit(self,*w):self.words+=list(w)
 def label(self,n):assert n not in self.labels;self.labels[n]=len(self.words)
 def branch(self,op,n):self.fix.append((len(self.words),n));self.emit(op,0)
 def z(self,reg,label):self.branch(0x38+(reg<<8),label)
 def nz(self,reg,label):self.branch(0x39+(reg<<8),label)
 def goto(self,label):self.branch(0x29,label)
 def new(self,r,t):self.emit(0x22+r*256,self.d.typ(t))
 def cast(self,r,t):self.emit(0x1f+r*256,self.d.typ(t))
 def const(self,r,v):self.emit(0x13+r*256,v&65535)
 def str(self,r,s):self.emit(0x1a+r*256,self.d.string(s))
 def get(self,dest,reg,c,n,t):self.emit((0x53 if t=='J' else 0x54)+dest*256+reg*4096,self.d.field(c,n,t))
 def put(self,src,reg,c,n,t):self.emit(0x5b+src*256+reg*4096,self.d.field(c,n,t))
 def call(self,kind,regs,c,n,ret,*args,to=None):
  count=len(regs);assert count==slots(args)+(kind!='s') and count<=5 and all(0<=x<=15 for x in regs),(regs,c,n,args)
  self.out=max(self.out,count);q=list(regs)+[0]*5
  self.emit({'v':0x6e,'i':0x72,'super':0x6f,'d':0x70,'s':0x71}[kind]+count*4096+q[4]*256,self.d.method(c,n,ret,*args),q[0]+q[1]*16+q[2]*256+q[3]*4096)
  if to is not None:
   assert ret!='V'
   self.emit((0x0c if short(ret)=='L' else 0x0b if ret=='J' else 0x0a)+256*to)
 def end(self):self.emit(0x0e)
 def catch(self,a,b,handler):self.trap=(a,b,handler);self.d.typ('Ljava/lang/Exception;')
 def encode(self,idx):
  w=[(idx[v[0]][v[1]] if type(v)==tuple else v) for v in self.words]
  for off,name in self.fix:
   delta=self.labels[name]-off;assert -32768<=delta<=32767 and delta;w[off+1]=delta&65535
  t=int(self.trap is not None);o=h(16,self.ins,self.out,t)+i(0,len(w))+h(*w)
  if t:
   a,b,c=[self.labels[n] for n in self.trap]
   o+=bytes(len(o)%4)+i(a)+h(b-a,1)+u(1)+u(1)+u(idx['T']['Ljava/lang/Exception;'])+u(c)
  return o
