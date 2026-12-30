"""Specialize the historical SQL templates for the verified release."""
import json
import pathlib
import re

m = json.loads(pathlib.Path("inputs/release.json").read_text())
step, books = m["checkpoint"], m["books"]
stem = f"dump/agregation-enriched-{books}-{step}"
if (m["schema_version"] != 1 or m["postgresql_major"] != 17
        or type(step) is not int or step < 1 or type(books) is not int or books < 1
        or not re.fullmatch("[0-9a-f]{40}", m["source_commit"])
        or not re.fullmatch("[0-9a-f]{64}", m["sha256"])
        or m["archive"] != stem + ".dump" or m["fingerprints"] != stem + ".fingerprints.txt"):
    raise ValueError("Invalid catalogue release")

for name in ("export", "export-graph"):
    sql = pathlib.Path(f"scripts/{name}.sql").read_text()
    for key in ("version", "checkpoint", "step"):
        sql = re.sub(rf"'{key}',\d+", f"'{key}',{step}", sql)
    sql = re.sub(r"'commit','[0-9a-f]{40}'", f"'commit','{m['source_commit']}'", sql)
    sql = re.sub(r"'sha256','[0-9a-f]{64}'", f"'sha256','{m['sha256']}'", sql)
    pathlib.Path(f"inputs/{name}.dynamic.sql").write_text(sql)
