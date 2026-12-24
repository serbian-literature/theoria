"""Record exact immutable Git versions for published Theoria TXT files.
Run after the text-containing commit is created in the repository and before
the metadata commit. The caller supplies that full Git commit SHA; unchanged
files keep their existing immutable version. Never use an unpushed path or a
commit not containing the supplied local text bytes.
"""
import argparse, hashlib, json, re
from pathlib import Path
import subprocess

ap=argparse.ArgumentParser()
ap.add_argument("commit",help="40-digit Git commit containing exact active TXT")
ap.add_argument("--repo",default=".",type=Path)
args=ap.parse_args()
assert re.fullmatch("[0-9a-f]{40}",args.commit),"Expected full commit hash"
root=args.repo
file=root/"corpus/text-versions.json"
rows=json.loads((root/"corpus/catalogue.json").read_text("utf-8"))
previous={(x["work_id"],x["lang"]):x for x in json.loads(file.read_text("utf-8"))} if file.exists() else {}
out=[]
for w in rows:
    for lang,path in [("sr",w.get("sr_reading_path") or w.get("sr_path")),("en",w.get("en_path"))]:
        if not path or (lang=="en" and w.get("translation_status") not in {"complete","reviewed","published","abridged"}):continue
        source=root/path
        if not source.is_file():raise FileNotFoundError(source)
        raw=source.read_bytes()
        sha=hashlib.sha256(raw).hexdigest()
        blob=hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\0"+raw).hexdigest()
        prior=previous.get((w["id"],lang))
        if prior and prior["sha256"]==sha and prior["path"]==path:
            out.append(prior)
        else:
            # A local checkout may not have the commit until fetched. Do not silently
            # skip verification; fetch the exact published commit before rerunning.
            actual=subprocess.check_output(["git","rev-parse",args.commit+":"+path],cwd=root,text=True).strip()
            assert actual==blob,(w["id"],lang,"commit did not contain current bytes")
            out.append(dict(work_id=w["id"],lang=lang,path=path,commit=args.commit,sha256=sha,blob_sha=blob))
file.write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n","utf-8")
print(f"{len(out)} text-version records across {len(rows)} works")

# Refresh reader statistics from exactly the same active local text witnesses.
subprocess.run(['node', str(root.resolve() / 'scripts/build_corpus_stats.cjs'), str(root.resolve())], check=True)
