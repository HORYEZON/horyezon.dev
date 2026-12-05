/**
 * lib/museum/live/defaultWords.ts — Multiplayer's built-in word list
 * (Admin → Multiplayer → Filter words → "Built-in list"): English, Filipino
 * and a little Bisaya.
 *
 * Ported from kalamari.arts unchanged. A word here shows as ##### in chat,
 * speech bubbles and name tags, the way Roblox does it.
 *
 * Matching is in filter.ts: whole words, any letter may be stretched
 * ("fuuuck"), common endings count ("bitches", "bobong"), look-alike digits
 * and symbols count ("sh1t", "@ss"), and letters spaced or dotted apart
 * ("f u c k", "g.a.g.o") are joined back up. An entry starting with "*" is
 * also found inside longer words ("gofuckyourself"), kept to words no ordinary
 * word contains. The owner can switch the whole list off, add their own words,
 * and list words that must never be hidden.
 *
 * Visitors may be young: this leans strict on purpose.
 */

export const DEFAULT_BLOCKED_WORDS: readonly string[] = [
  // ── English ──────────────────────────────────────────────────────────────
  "*fuck", "fck", "fuk", "fuq", "fking", "wtf", "stfu", "*motherfucker", "mf",
  "shit", "shitty", "bullshit", "dipshit", "horseshit", "shithead",
  "bitch", "biatch", "bastard", "asshole", "ass", "arse", "arsehole", "jackass", "dumbass", "badass",
  "dick", "dickhead", "cock", "cocksucker", "prick", "pussy", "*cunt", "twat", "wanker", "bollocks",
  "slut", "whore", "skank", "thot", "hoe", "douche", "douchebag",
  "fag", "*faggot", "*nigger", "*nigga", "retard", "retarded", "spastic", "tranny", "chink", "gook", "kike", "spic",
  "piss", "pissed", "cum", "jizz", "porn", "porno", "pornhub", "xxx", "sex", "sexy", "nude", "nudes", "naked",
  "boob", "boobs", "tits", "titties", "penis", "vagina", "dildo", "horny", "milf", "blowjob", "handjob", "anal", "orgasm",
  "rape", "raped", "rapist", "molest", "pedo", "pedophile", "kys", "kill yourself", "kill urself", "kill your self",
  "nazi", "hitler", "heil hitler",
  // ── Filipino ─────────────────────────────────────────────────────────────
  "*putangina", "putang ina", "puta", "pota", "*potangina", "*tangina", "tang ina", "*kingina", "*ampota",
  "*putragis", "punyeta", "punyemas", "inamo",
  "gago", "gaga", "gagu", "tanga", "bobo", "boba", "ulol", "ulul", "olol", "tarantado", "tarantada",
  "leche", "letse", "kupal", "pakshet", "pakyu", "pak yu", "hinayupak", "siraulo", "sira ulo", "engot",
  "gunggong", "animal ka", "hayop ka", "tae", "tarugo",
  "burat", "titi", "tite", "puke", "pekpek", "kantot", "*kantutan", "jakol", "salsal", "bayag", "iyot", "chupa",
  "tamod", "libog", "malibog", "kiffy",
  // ── Bisaya ───────────────────────────────────────────────────────────────
  "yawa", "pisti", "piste", "buang", "giatay", "bilat", "oten", "*pisting yawa", "atay ka",
];
