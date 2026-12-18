// Static guide content: the six-step voter journey and the election timeline.

export const JOURNEY = [
  {
    id: "register",
    title: "Register as a voter",
    when: "Any time; at least a few weeks before the election",
    points: [
      "Citizens aged 18+ on a qualifying date (1 Jan, 1 Apr, 1 Jul, 1 Oct) can enrol. 17-year-olds can apply in advance.",
      "Fill Form 6 at voters.eci.gov.in or in the Voter Helpline app. NRIs use Form 6A.",
      "Upload a photo, proof of age and proof of address. Save the reference number.",
    ],
    ask: "How do I register as a first-time voter using Form 6?",
  },
  {
    id: "roll",
    title: "Check your name on the electoral roll",
    when: "After approval, and again before every election",
    points: [
      "Search at electoralsearch.eci.gov.in by EPIC number, personal details or mobile number.",
      "Only people whose names are on the roll can vote, even if they have a voter ID card.",
      "Wrong details or moved house? Use Form 8 to correct or shift your entry.",
    ],
    ask: "How do I check if my name is on the electoral roll, and what if it is missing?",
  },
  {
    id: "booth",
    title: "Find your polling booth",
    when: "In the days before polling",
    points: [
      "Your polling station is listed in the electoral search result and on the voter information slip.",
      "Note your part number and serial number; it speeds things up at the booth.",
      "Unsure? Call the Voter Helpline 1950 or ask your Booth Level Officer (BLO).",
    ],
    ask: "How do I find my polling booth and my serial number?",
  },
  {
    id: "documents",
    title: "Get your documents ready",
    when: "The night before",
    points: [
      "Carry your EPIC (voter ID) or one of the ECI-approved photo IDs such as Aadhaar, passport, driving licence or PAN card.",
      "Keep the voter information slip handy; it helps officials find you, but it is not a photo ID.",
      "Phones are not allowed inside the voting compartment.",
    ],
    ask: "Which documents can I carry to vote if I don't have my voter ID card?",
  },
  {
    id: "polling",
    title: "Vote on polling day",
    when: "Polling day, usually 7 AM to 6 PM",
    points: [
      "Officer 1 checks your name and ID. Officer 2 inks your left forefinger and takes your signature. Officer 3 enables the ballot unit.",
      "Press the blue button next to your candidate on the EVM. The VVPAT shows your choice on a slip for about 7 seconds.",
      "NOTA (None of the Above) is available if you do not wish to vote for any candidate.",
    ],
    ask: "What exactly happens inside the polling station when I go to vote?",
  },
  {
    id: "results",
    title: "Follow counting and results",
    when: "Counting day announced in the ECI schedule",
    points: [
      "Postal ballots are counted first, then EVMs round by round in front of observers and candidates' agents.",
      "VVPAT slips from randomly selected polling stations are matched with EVM counts.",
      "The Returning Officer declares the winner. Live trends are on results.eci.gov.in.",
    ],
    ask: "How are votes counted and how are election results declared in India?",
  },
];

export const TIMELINE = [
  { title: "Election announced", detail: "ECI publishes the schedule. The Model Code of Conduct comes into force immediately." },
  { title: "Notification & nominations", detail: "Candidates file nominations; they are scrutinised and can be withdrawn by a set date." },
  { title: "Campaign period", detail: "Parties and candidates campaign under the Model Code of Conduct and spending limits." },
  { title: "Silence period", detail: "Public campaigning stops 48 hours before polling ends in a constituency." },
  { title: "Polling day", detail: "Voters cast their votes on EVMs with VVPAT. Large elections run in several phases." },
  { title: "Counting & results", detail: "Votes are counted on a single announced day and Returning Officers declare results." },
];

/** Whitelisted official destinations; Gemini may only reference these keys. */
export const LINKS = {
  voters_portal: { label: "Voters' Service Portal", href: "https://voters.eci.gov.in/" },
  electoral_search: { label: "Search the electoral roll", href: "https://electoralsearch.eci.gov.in/" },
  eci: { label: "Election Commission of India", href: "https://www.eci.gov.in/" },
  helpline: { label: "Voter Helpline 1950", href: "tel:1950" },
  know_your_candidate: { label: "Know your candidate (affidavits)", href: "https://affidavit.eci.gov.in/" },
};
