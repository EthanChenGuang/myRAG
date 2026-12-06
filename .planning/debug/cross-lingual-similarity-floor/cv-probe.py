import json, os, ssl, sys, urllib.request, math
CV_EXPERIENCE = """Professional experience and certifications
- 2016 to present: Senior Data Engineer, Larkspur Analytics, Turin.
- 2014 to 2016: Junior Analyst, Northwind Data Ltd., Milan.
Certifications
- Certified Cloud Practitioner, 2017
- Professional Data Engineer, 2018
- Certified Kubernetes Application Developer, 2019
- Certified Scrum Master, 2019
- ITIL Foundation v4, 2020
- Azure Data Fundamentals, 2020
- Databricks Lakehouse Fundamentals, 2021
- Terraform Associate, 2021
- Snowflake SnowPro Core, 2022
- Google Cloud Professional Architect, 2022
- Certified Information Systems Auditor, 2022
- Prince2 Foundation, 2023
- Six Sigma Green Belt, 2023
- TOGAF 9 Foundation, 2023
- AWS Machine Learning Specialty, 2024
- Linux Foundation Certified Engineer, 2024
- Advanced Spark Developer, 2024
- Data Governance Professional, 2025"""
CV_PROFILE = """Jordan Vale. Data engineer based in Turin with ten years of experience building data platforms, reporting pipelines and analytics tooling for mid-size companies. Contact details available on request."""
CV_EDU = """Education
- 2010 to 2013: Bachelor of Science in Computer Engineering, Polytechnic University of Turin.
- 2005 to 2010: High school diploma (scientific studies), Liceo Galileo, Novara."""
JOB_FIRST = """Experience: 2014 to 2016, Junior Analyst at Northwind Data Ltd., Milan. First professional role after university."""
JOB_SECOND = """Experience: 2016 to present, Senior Data Engineer at Larkspur Analytics, Turin."""
CERTS = CV_EXPERIENCE.split("Certifications",1)[1]
chunks = {"experience_certs(%d chars)" % len(CV_EXPERIENCE): CV_EXPERIENCE, "profile": CV_PROFILE, "education": CV_EDU,
          "c:job_first_only": JOB_FIRST, "c:job_second_only": JOB_SECOND, "certs_only": "Certifications"+CERTS}
queries = {
 "first_job": {"zh": "第一份工作是什么？", "it": "Qual è stato il primo lavoro?", "en": "What was the first job?",
               "zh->en": "What was the first job?", "it->en": "What was the first job?"},
 "who_is": {"zh": "Jordan Vale 是谁？", "it": "Chi è Jordan Vale?", "en": "Who is Jordan Vale?"},
 "high_school": {"zh": "我在哪里上的高中？", "it": "Dove ho frequentato il liceo?", "en": "Where did I go to high school?",
                 "zh->en": "Where did I attend high school?"},
 "bachelor": {"zh": "我的学士学位是什么？", "it": "In cosa mi sono laureato alla triennale?", "en": "What is my bachelor's degree?",
              "it->en": "What did I get my bachelor's degree in?"},
}
texts = list(chunks.values()) + [q for g in queries.values() for q in g.values()]
texts = list(dict.fromkeys(texts))
model = sys.argv[1] if len(sys.argv) > 1 else "text-embedding-3-small"
body = json.dumps({"model": "openai/"+model, "input": texts}).encode()
req = urllib.request.Request("https://openrouter.ai/api/v1/embeddings", data=body, headers={"Content-Type": "application/json", "Authorization": "Bearer sk-dummy"})
ctx = ssl.create_default_context(cafile="/root/.ccr/ca-bundle.crt")
resp = json.load(urllib.request.urlopen(req, context=ctx, timeout=60))
vec = {t: d["embedding"] for t, d in zip(texts, resp["data"])}
def cos(a, b): return sum(x*y for x, y in zip(a, b)) / math.sqrt(sum(x*x for x in a) * sum(y*y for y in b))
out = {"model": "openai/"+model, "usage": resp.get("usage"), "rows": []}
for qk, g in queries.items():
    for lang, q in g.items():
        row = {"question": qk, "lang": lang, **{ck: round(cos(vec[q], vec[ct]), 4) for ck, ct in chunks.items()}}
        out["rows"].append(row)
json.dump(out, open(f"cosines-{model}.json", "w"), indent=1)
cols = list(chunks)
print(model, out["usage"])
print("%-12s %-7s " % ("q", "lang") + " ".join("%10s" % c[:10] for c in cols))
for r in out["rows"]:
    print("%-12s %-7s " % (r["question"], r["lang"]) + " ".join("%10.4f" % r[c] for c in cols))
