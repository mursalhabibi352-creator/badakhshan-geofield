from mcp.server.fastmcp import FastMCP
from mcp.types import ToolAnnotations
import sqlite3, os, re
from indexer import DB,normalize
mcp=FastMCP("MAIMI Scientific Memory V2",host="127.0.0.1",port=8788)
ro=ToolAnnotations(readOnlyHint=True,destructiveHint=False,idempotentHint=True,openWorldHint=False)
def db():
    c=sqlite3.connect(DB.resolve().as_uri()+"?mode=ro",uri=True,timeout=15);c.row_factory=sqlite3.Row;return c
@mcp.tool(annotations=ro)
def library_status()->dict:
    """List indexed source coverage. Local read-only index, not automatic scientific validation."""
    with db() as c:
        summary=[dict(r) for r in c.execute("SELECT status,count(*) AS count FROM sources GROUP BY status")]
        sources=[dict(r) for r in c.execute("SELECT id AS book_id,path,status,detail FROM sources ORDER BY path LIMIT 250")]
        return {"summary":summary,"sources":sources,"list_limit":250}
@mcp.tool(annotations=ro)
def search_books(query:str,limit:int=10)->list[dict]:
    """Full-text keyword search across indexed books and cataloged laboratory data, with source IDs and record/page pointers."""
    terms=re.findall(r"[^\W_]+",normalize(query),flags=re.UNICODE)[:20]
    if not terms:return []
    q=" OR ".join('"'+x+'"' for x in terms)
    with db() as c:
        return [dict(r) for r in c.execute("SELECT book_id,title,page,snippet(pages,3,'[',']',' … ',40) AS excerpt FROM pages WHERE pages MATCH ? ORDER BY bm25(pages) LIMIT ?",(q,max(1,min(limit,30))))]
@mcp.tool(annotations=ro)
def read_page(book_id:str,pdf_page:int)->dict:
    """Return indexed text for a page or a ZIP member catalog record. Does not read arbitrary paths."""
    with db() as c:
        r=c.execute("SELECT book_id,title,page,body FROM pages WHERE book_id=? AND page=? LIMIT 1",(book_id,str(pdf_page))).fetchone()
        if not r:return {"error":"No indexed record found"}
        d=dict(r);d["truncated"]=len(d["body"])>16000;d["body"]=d["body"][:16000];return d
if __name__=="__main__": mcp.run(transport="streamable-http")
