"""Practice envelope: six marbles race. The seed is the public drand beacon that opens the
envelope, so nobody can know the winner while calls are being sealed, and anyone can rerun it.

    BEACON=<signature hex> python3 race.py

Integers and SHA-256 only, so every machine prints exactly the same line.
"""
import hashlib, json, os

NAMES = ["Amber", "Basalt", "Coral", "Dune", "Ember", "Fern"]
FINISH = 1000


def main():
    seed = os.environ["BEACON"].strip().lower()
    bytes.fromhex(seed)  # refuse anything that is not hex
    at, ticks, n = [0] * len(NAMES), [], 0
    while max(at) < FINISH or at.count(max(at)) > 1:  # a dead heat runs on until somebody leads
        step = hashlib.sha256(f"{seed}:{n}".encode()).digest()
        at = [p + 8 + step[i] % 25 for i, p in enumerate(at)]
        ticks.append(list(at))
        n += 1
    winner = NAMES[at.index(max(at))]
    print(json.dumps({"winner": winner, "ticks": ticks}, separators=(",", ":")))


main()
