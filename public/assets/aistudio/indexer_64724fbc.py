import os, json, sqlite3, hashlib, zipfile, re, argparse
from pathlib import Path
import fitz
ROOT=Path(os.getenv("MAIMI_ROOT",r"D:\MAIMI GEO ATLAS MAIN FOLDER\MAIMI Scientific Research Library"))
DB=Path(os.getenv("MAIMI_DB",str(Path(__file__).parent/"index.sqlite3")))
def normalize(s):
    return str(s).replace("ي","ی").replace("ك","ک").replace("\u200c"," ")
def connect():
    c=sqlite3.connect(DB,timeout=30)
    c.execute("PRAGMA journal_mode=WAL")
    c.executescript("""CREATE TABLE IF NOT EXISTS sources(id TEXT PRIMARY KEY,path TEXT UNIQUE,mtime INT,size INT,status TEXT,detail TEXT);
    CREATE VIRTUAL TABLE IF NOT EXISTS pages USING fts5(book_id UNINDEXED,title,page UNINDEXED,body, tokenize='unicode61');""")
    return c
def iter_pages(p):
    ext=p.suffix.lower()
    if ext==".pdf":
        with fitz.open(p) as d:
            for i,page in enumerate(d,1): yield i,page.get_text()
    elif ext==".json":
        d=json.loads(p.read_text(encoding="utf-8-sig"))
        if isinstance(d,dict) and isinstance(d.get("pages"),list):
            for i,x in enumerate(d["pages"],1):
                if isinstance(x,dict): yield x.get("page_number",x.get("pdf_page",i)),str(x.get("text",x.get("content","")))
                else: yield i,str(x)
        else: yield 1,json.dumps(d,ensure_ascii=False)
    elif ext==".zip":
        if not (p.name.lower().startswith("xy_raw") or p.name.lower().startswith("microprobe_data")): raise ValueError("Non-reference ZIP excluded; extract scientific documents into a dedicated folder manually")
        with zipfile.ZipFile(p) as z:
            for i,n in enumerate(z.namelist(),1):
                if n.endswith("/"): continue
                info=z.getinfo(n)
                label=n.split("__")
                body=f"Archive member: {n}\nMineral: {label[0]}\nSample: {label[1] if len(label)>1 else ''}\n"
                if p.name.lower().startswith("xy_raw") and n.lower().endswith(".txt"):
                    with z.open(info) as s:
                        body+="".join(line.decode("utf-8",errors="replace") for _,line in zip(range(30),s) if line.startswith(b"##"))
                yield i,body
    elif ext in {".txt",".csv",".md"}:
        yield 1,p.read_text(encoding="utf-8-sig",errors="replace")
    else: raise ValueError("unsupported")
def run(root=ROOT):
    if not root.is_dir(): raise SystemExit(f"Folder not found: {root}")
    c=connect()
    for p in sorted(root.rglob("*")):
        if not p.is_file() or p.is_symlink() or p.suffix.lower() not in {".pdf",".json",".txt",".csv",".md",".zip"}: continue
        try: p.resolve().relative_to(root.resolve())
        except ValueError: continue
        rel=str(p.relative_to(root)); key=hashlib.sha256(rel.encode()).hexdigest()[:20]; st=p.stat()
        prev=c.execute("SELECT mtime,size,status FROM sources WHERE id=?",(key,)).fetchone()
        if prev and prev[:2]==(st.st_mtime_ns,st.st_size) and prev[2] in {"indexed","partial","excluded"}: continue
        c.execute("DELETE FROM pages WHERE book_id=?",(key,)); count=0; blank=0
        try:
            for no,body in iter_pages(p):
                if not str(body).strip(): blank+=1; continue
                c.execute("INSERT INTO pages VALUES(?,?,?,?)",(key,p.name,str(no),normalize(body)));count+=1
            status="partial" if blank or not count or p.suffix.lower()==".zip" or p.suffix.lower()==".json" else "indexed"
            detail=f"{count} searchable records; {blank} blank; ZIP indexes archive members and XRD headers only; JSON OCR requires review"
        except Exception as e:
            c.execute("DELETE FROM pages WHERE book_id=?",(key,));status="excluded";detail=str(e)[:500]
        c.execute("INSERT OR REPLACE INTO sources VALUES(?,?,?,?,?,?)",(key,rel,st.st_mtime_ns,st.st_size,status,detail)); c.commit()
        print(status,rel,detail,flush=True)
    c.close()
if __name__=="__main__":
    run()
