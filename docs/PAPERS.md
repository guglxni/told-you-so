# Papers

The research behind the maths, what the app takes from each paper, and whether there is code you can use. Each paper below was opened on 26 December 2026, unless the last section says otherwise. "Opened" means the relevant parts were read, not that every proof was checked.

**In one line each:** sealing comes from *tlock* (2023), opening keys from *BLS signatures* (2001), honest points from the *Brier score* (1950, through Gneiting and Raftery 2007), two readers from doubts about *independent failure* (1986), and clocks from *Cristian* (1989).

## 1. The sealing scheme

**[tlock: Practical Timelock Encryption from Threshold BLS](https://eprint.iacr.org/2023/189)**, Nicolas Gailly, Kelsey Melissaris, Yolan Romailler, 2023.

- **Says:** a network that signs round numbers on a schedule can also serve as a timelock. You encrypt to a round, and its signature is the key. Theorem 1 states the security, with the full proof left for later.
- **We take:** the whole sealing and opening method, in [01-SEALING](math/01-SEALING.md).
- **Code:** use [`tlock-js`](https://github.com/drand/tlock-js) (TypeScript, installed). [`tlock`](https://github.com/drand/tlock) (Go) and [`tlock-rs`](https://github.com/thibmeu/tlock-rs) (Rust) are for checking. [`timevault`](https://github.com/drand/timevault) is drand's own demo web page. We also rebuilt Algorithms 1 and 2 on maintained libraries, and both versions open each other's seals.

## 2. Encrypting to a name

**[Identity-Based Encryption from the Weil Pairing](https://eprint.iacr.org/2001/090)**, Dan Boneh and Matthew Franklin, 2001.

- **Says:** you can encrypt to any text, such as an email address, and a key server can make the matching key later.
- **We take:** the step `V = σ ⊕ H2(e(Q, P)^k)`. Our "name" is a round number, and drand is the key server.
- **Code:** inside `tlock-js`, in `src/crypto/ibe.ts`. The pairing comes from [`noble-curves`](https://github.com/paulmillr/noble-curves).

## 3. Signatures that serve as keys

**[Short signatures from the Weil pairing](https://www.iacr.org/archive/asiacrypt2001/22480516.pdf)**, Dan Boneh, Ben Lynn, Hovav Shacham, Asiacrypt 2001.

- **Says:** a signature can be a single point, checked with a pairing, with nothing random in it.
- **We take:** `e(S, g2) = e(Q, P)`, which checks every beacon. Nothing random means one valid signature a round, so drand can't choose among several.
- **Code:** in `drand-client` and `noble-curves`, both used.

## 4. Splitting the key

**[Efficient threshold signature, multisignature and blind signature schemes based on the Gap-Diffie-Hellman-group signature scheme](https://eprint.iacr.org/2002/118)**, Alexandra Boldyreva, 2002.

- **Says:** a key for these signatures can be split so that any large enough part of a group signs together, and a smaller part can't.
- **We take:** the reason nobody holds drand's key, and so the reason we can't open early.
- **Code:** [`drand/drand`](https://github.com/drand/drand) (Go) runs it. We only use the network.

**[Scalable Bias-Resistant Distributed Randomness](https://ieee-security.org/TC/SP2017/papers/413.pdf)**, Ewa Syta and others, IEEE S&P 2017. How a group makes public random numbers that no member can steer. Background for the race. The paper doesn't mention drand by name.

**[Time-lock puzzles and timed-release crypto](https://dspace.mit.edu/bitstream/handle/1721.1/149822/MIT-LCS-TR-684.pdf)**, Ronald Rivest, Adi Shamir, David Wagner, 1996. The first treatment of "encrypt to the future". It offers two ways: a slow sum that takes a set amount of computing, or trusted agents that release a key. We use the second, because a slow sum can't hit 9:00 PM exactly on every phone.

## 5. Refusing altered seals

**[Secure integration of asymmetric and symmetric encryption schemes](https://rd.springer.com/content/pdf/10.1007/3-540-48405-1_34.pdf)**, Eiichiro Fujisaki and Tatsuaki Okamoto, CRYPTO 1999.

- **Says:** derive the randomness from the message, so whoever opens it can rebuild the locked text and compare.
- **We take:** the check `H3(σ', m')·g2 = U`.
- **Code:** in `tlock-js` and in our second opener.

## 6. Fingerprints

**[Practical and provably-secure commitment schemes from collision-free hashing](https://people.csail.mit.edu/shaih/pubs/hm96.pdf)**, Shai Halevi and Silvio Micali, CRYPTO 1996.

- **Says:** hashing a message with random bytes is a natural way to commit, but "no collisions" alone doesn't prove that it hides the message. It gives a scheme with a proof.
- **We take:** the warning. We use the simple way with 32 random bytes and say which assumption it needs, in [02-FINGERPRINTS](math/02-FINGERPRINTS.md).
- **Code:** none needed.

## 7. One list for everybody

**[Certificate Transparency 2.0, RFC 9162](https://www.rfc-editor.org/rfc/rfc9162.html)**, 2021. A standard, not a paper.

- **Says:** a public log must show everybody the same list, and people must be able to compare what they were shown.
- **We take:** the name for the danger, a "split view", and the outside copy of the envelope's fingerprint. Also the habit of labelling hashes by purpose.
- **Code:** none. A room is small enough to download whole, so we don't need its tree.

## 8. Scoring

**[Strictly proper scoring rules, prediction, and estimation](https://sites.stat.washington.edu/raftery/Research/PDF/Gneiting2007jasa.pdf)**, Tilmann Gneiting and Adrian Raftery, Journal of the American Statistical Association 102, 2007.

- **Says:** what "proper" means: nobody gains by saying something other than what they believe. The Brier score is proper for any number of answers. It also gives a proper score for ranges (its equation 43).
- **We take:** `quadratic()`, and the interval score as a later choice for numbers.
- **Code:** [`scoringrules`](https://github.com/frazane/scoringrules) (Python, Apache-2.0) to check ours: they agree. [`scoringutils`](https://github.com/epiforecasts/scoringutils) (R, MIT) also exists. [`properscoring`](https://github.com/properscoring/properscoring) hasn't changed since 2022. None is needed in the app, where the rule is five lines.

**[Incentive-Compatible Forecasting Competitions](https://arxiv.org/abs/2101.01816)**, Jens Witkowski, Rupert Freeman, Jennifer Wortman Vaughan, David Pennock, Andreas Krause, 2021.

- **Says:** giving a prize to the top score breaks the honesty property, because extreme answers win more often.
- **We take:** averages and no prizes. We don't use their fix, which picks winners partly by chance.

**[Probability Elicitation, Scoring Rules, and Competition Among Forecasters](https://pubsonline.informs.org/doi/abs/10.1287/mnsc.1070.0729)**, Kenneth Lichtendahl and Robert Winkler, Management Science, 2007. The same worry from an earlier paper. **Only the summary was opened.**

**[Interval Estimation for a Binomial Proportion](https://repository.upenn.edu/handle/20.500.14332/47517)**, Lawrence Brown, Tony Cai, Anirban DasGupta, 2001. **Only the summary page was opened.** It recommends the Wilson interval for small counts. We use it for "your 80% came true 7 times out of 10". No library: it's two lines.

**[Increasing the Reliability of Reliability Diagrams](https://www.lse.ac.uk/CATS/Assets/PDFs/Publications/Papers/2007/73-IncreasingReliabilityDiagrams-2006-Brocker-Smith.pdf)**, Jochen Bröcker and Leonard Smith, Weather and Forecasting 22, 2007. **Only the opening page was read.** A chart of "said" against "happened" misleads unless it shows how far off it could be by luck. We take the habit of drawing the range. Fatebook has such a chart to look at.

## 9. Votes

**[A Set of Independent Necessary and Sufficient Conditions for Simple Majority Decision](https://econometricsociety.org/publications/econometrica/1952/10/01/set-independent-necessary-and-sufficient-conditions-simple)**, Kenneth May, Econometrica 20, 1952. **The paper itself wasn't opened,** only the journal's page and [lecture slides](https://staff.science.uva.nl/u.endriss/teaching/modern-classics-2009/slides/may.pdf) that state the theorem.

- **Says:** between two choices, majority rule is the only one that always gives a result, treats all voters alike, treats both choices alike, and responds to a changed vote.
- **We take:** the majority vote. We ask for more than half of everyone who sealed, which is stricter than May's rule, since people who don't vote count too.

## 10. Two readers

**[An Experimental Evaluation of the Assumption of Independence in Multiversion Programming](https://www.kth.se/social/files/564df871f2765419e306178d/KnightLeveson.pdf)**, John Knight and Nancy Leveson, IEEE Transactions on Software Engineering 12, 1986.

- **Says:** 27 versions of one program, written separately and tested a million times, failed together far more often than they would by chance.
- **We take:** modesty. Two readers that agree are better than one and are not proof. So they come from different companies, and the room can overrule them ([04-SETTLING](math/04-SETTLING.md)).

## 11. Pages that give orders

**[Not what you've signed up for: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection](https://arxiv.org/abs/2302.12173)**, Kai Greshake and others, 2023.

- **Says:** text inside a page can take over a model that reads it.
- **We take:** a page reader with no tools and no secrets, whose output is checked by code.
- **Code:** Mastra's guardrails help, and the design doesn't depend on them.

## 12. Clocks

**[Probabilistic clock synchronization](https://web.eecs.umich.edu/~manosk/assets/papers/Cristian.pdf)**, Flaviu Cristian, 1989.

- **Says:** ask a server for the time, halve the round trip, and know the largest possible error. Ask again if the trip was slow.
- **We take:** the countdown's correction and the measured gap between screens ([05-RACE-AND-TIME](math/05-RACE-AND-TIME.md)).
- **Code:** none needed. It's three lines.

## 13. How strong the curve is

BLS12-381 was meant to give about 128 bits of strength. Later estimates are lower.

- **[NCC Group](https://www.nccgroup.com/research/estimating-the-bit-security-of-pairing-friendly-curves/)** puts it near 120 bits.
- **[Twisted Towers](https://eprint.iacr.org/2026/2831)**, Gautam Botrel, 2026, estimates about 2^115.7 steps for an attack, and says the curve's practical security is unchanged.
- **[Guillevic and Singh, 2021](https://journals.flvc.org/mathcryptology/article/view/125142)** describe how such estimates are made. The page we read gives no figure for this curve.

For friends' predictions that become public anyway, any of these is far more than enough.

## 14. Also from drand

- [How its timelock works and can fail](https://docs.drand.love/docs/timelock-encryption/)
- [Its security model](https://docs.drand.love/docs/security-model/)
- [The network we use, quicknet](https://docs.drand.love/blog/2023/10/16/quicknet-is-live)
- [The 2023 audit by Kudelski](https://docs.drand.love/blog/2023/05/26/tlock-security-assessment), which covered `tlock-js`: 1 high, 5 medium and 3 low findings, fixed
- [The age file format](https://github.com/C2SP/C2SP/blob/main/age.md), which holds a seal

**Read and not used:** Li, Majumdar and Pournaras, [arXiv 2401.05947](https://arxiv.org/abs/2401.05947), timed release on a blockchain. We don't need a chain.

## Not opened

Don't quote these as read.

- **G. W. Brier, "Verification of forecasts expressed in terms of probability", Monthly Weather Review 78, 1950.** The journal's site refused the page twice. What we say about the score comes from Gneiting and Raftery.
- **May, 1952,** the paper itself, as noted above.
- The full text behind the three "summary only" entries in section 8.
