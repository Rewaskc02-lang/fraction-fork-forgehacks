"""Extract anonymous tally inputs for the two open-response fraction-addition items."""
import argparse
from collections import Counter
import json
import re

from rdata import read_rda


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("study_data", help="The published ParamIndivDiffsFraDec.RData file")
    args = parser.parse_args()

    columns = ["notation", "operation", "prob", "ans"]
    trials = read_rda(args.study_data)["calc.data"].loc[:, columns]
    addition = trials[(trials["notation"] == "fra") & (trials["operation"] == "add")]
    counts = Counter()
    for problem, answer in addition[["prob", "ans"]].itertuples(index=False, name=None):
        text = str(answer).strip()
        numeric = (
            r"[0-9]{1,3}(?:\s*/\s*[0-9]{1,3})?"
            r"|[0-9]{0,3}\.[0-9]{1,3}"
            r"|[0-9]{1,3}\s+[0-9]{1,3}\s*/\s*[0-9]{1,3}"
        )
        value = text if re.fullmatch(numeric, text) else None
        counts[(str(problem), value)] += 1

    print(json.dumps([
        {"problem": problem, "answer": answer, "count": count}
        for (problem, answer), count in counts.items()
    ]))


if __name__ == "__main__":
    main()
