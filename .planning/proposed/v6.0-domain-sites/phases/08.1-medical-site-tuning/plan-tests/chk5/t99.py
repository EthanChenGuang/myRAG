import lib, t08, t09, t10
from lib import command
def go(sc):
    t08.scenario=t09.scenario=t10.scenario=sc
    f = lambda r, j=None: {"08-in-memory.md": r, **({"08-in-memory.json": j} if j is not None else {}), **lib.OPS("08")} if hasattr(lib,"OPS") else None
    F = lambda r, j=None: {"08-in-memory.md": r, **({"08-in-memory.json": j} if j is not None else {}), **t08.OPS("08")}
    k = dict(licence=t08.LIC8)
    for x in ["headroom: not shown (default pool recall at 50 = 0.912)", "- headroom: not shown (default pool recall at 50 = 0.912)", "Headroom: not shown", "H1 M10: not run (cap)", "- H1 M10: not run (cap)", "open reranker close to hosted: no", "- open reranker close to hosted: no", "H2 M14: not run (cap)", "MEMORY spend: $9.90", "H2 rented host inputs: chunks=1900 questions=340 customer documents=3", "- H2 rented host inputs: chunks=1900 questions=340 customer documents=3", "dictionary simulation: shown worse", "H2 hosted calls: reference lists and models"]:
        for n in (2,3):
            body = (t08.t2() if n==2 else t08.t3(**t08.RENT)) + [x]
            sc("K08.%d[%s]"%(n,x), "FAIL", "FAIL", "contradiction", command("08", n), files=F(body, t08.h1j()), **k)
