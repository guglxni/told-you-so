import { fetchBeacon } from "drand-client";
import { envelopeRoot, heldBeacon, openCall, openingRound, openingTime, type Beacon } from "./seal";

export type Proof = {
  envelopeId: string; terms: unknown[]; root: string; beacon: Beacon;
  seals: { seatId: string; name: string; commitment: string; sealed: string }[];
};

/** Repeats every step from the public parts alone. Used by the check page and by scripts/check.ts. */
export async function inspect(p: Proof): Promise<{ what: string; ok: boolean }[]> {
  const opensAt = Number(p.terms[11]), round = Number(p.terms[12]);
  const keyOk = await fetchBeacon(heldBeacon(p.beacon), p.beacon.round).then(() => true, () => false);
  let opened = 0;
  for (const s of p.seals) {
    const call = await openCall(s.sealed, s.commitment, p.beacon).catch(() => null);
    if (call?.envelopeId === p.envelopeId && call.seatId === s.seatId) opened++;
  }
  return [
    { what: "The question, the rule, every name and every seal give the fingerprint fixed at closing.", ok: envelopeRoot(p.terms, p.seals) === p.root && p.terms[0] === p.envelopeId },
    { what: "The key is a real drand quicknet signature for its round.", ok: keyOk },
    { what: "That round is the one these terms promised, and it could not exist before the opening time.",
      ok: p.beacon.round === round && openingRound(opensAt) === round && openingTime(round) >= opensAt },
    { what: `${opened} of ${p.seals.length} seals open with that key and match their own fingerprints.`, ok: opened === p.seals.length },
  ];
}
