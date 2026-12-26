import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

/** SHA-256 of a text, in hex. The same in a browser and on the server. */
export const fingerprint = (text: string) => bytesToHex(sha256(utf8ToBytes(text)));
