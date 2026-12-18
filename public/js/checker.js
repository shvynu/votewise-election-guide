// Deterministic "Am I ready to vote?" logic. Pure functions: shared by the UI and the unit tests.

/** Qualifying dates for enrolment on the electoral roll (month index, day). */
const QUALIFYING_DATES = [
  [0, 1],
  [3, 1],
  [6, 1],
  [9, 1],
];

/** Formats a Date as "1 April 2027" without depending on the runtime locale. */
export function formatDate(date) {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${date.getUTCDate()} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** Whole years between dob and on (both UTC dates). */
export function ageOn(dob, on) {
  let age = on.getUTCFullYear() - dob.getUTCFullYear();
  const beforeBirthday =
    on.getUTCMonth() < dob.getUTCMonth() || (on.getUTCMonth() === dob.getUTCMonth() && on.getUTCDate() < dob.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

/** First qualifying date (1 Jan / 1 Apr / 1 Jul / 1 Oct) on or after `date`. */
export function nextQualifyingDate(date) {
  const year = date.getUTCFullYear();
  for (const y of [year, year + 1]) {
    for (const [m, d] of QUALIFYING_DATES) {
      const q = new Date(Date.UTC(y, m, d));
      if (q >= date) return q;
    }
  }
  throw new Error("unreachable");
}

const FORM_FOR_SITUATION = {
  new: { form: "Form 6", label: "New voter registration" },
  nri: { form: "Form 6A", label: "Registration as an overseas (NRI) elector" },
  moved: { form: "Form 8", label: "Shifting of residence" },
  correction: { form: "Form 8", label: "Correction of entries / replacement EPIC" },
  registered: { form: null, label: "Already registered" },
};

/**
 * @param {{ dob: string, citizen: boolean, situation: keyof typeof FORM_FOR_SITUATION }} input
 * @param {Date} [today]
 * @returns {{ status: "ready" | "apply" | "advance" | "too-young" | "not-eligible", headline: string, form: string | null, actions: string[] }}
 */
export function checkReadiness(input, today = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.dob ?? "");
  if (!match) throw new RangeError("Enter your date of birth.");
  const dob = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const now = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  if (Number.isNaN(dob.getTime()) || dob > now) throw new RangeError("Enter a valid date of birth in the past.");
  const option = FORM_FOR_SITUATION[input.situation];
  if (!option) throw new RangeError("Choose your situation.");

  if (!input.citizen) {
    return {
      status: "not-eligible",
      headline: "Only Indian citizens can register as voters in India.",
      form: null,
      actions: ["If you hold Indian citizenship abroad, choose “I live outside India (NRI)”."],
    };
  }

  const age = ageOn(dob, now);
  const eighteenth = new Date(Date.UTC(dob.getUTCFullYear() + 18, dob.getUTCMonth(), dob.getUTCDate()));
  const roll = nextQualifyingDate(eighteenth);

  if (age < 17) {
    const seventeenth = new Date(Date.UTC(dob.getUTCFullYear() + 17, dob.getUTCMonth(), dob.getUTCDate()));
    return {
      status: "too-young",
      headline: `You can apply in advance from ${formatDate(seventeenth)}.`,
      form: "Form 6",
      actions: [
        `You turn 18 on ${formatDate(eighteenth)} and can be added to the roll from the qualifying date ${formatDate(roll)}.`,
        "Keep proof of age (birth certificate, Class 10 marksheet, Aadhaar or passport) and proof of address ready.",
      ],
    };
  }

  if (age === 17) {
    return {
      status: "advance",
      headline: `You can apply now in advance with ${option.form ?? "Form 6"}.`,
      form: option.form ?? "Form 6",
      actions: [
        `Your name will be added to the roll from the qualifying date ${formatDate(roll)}.`,
        "Apply at voters.eci.gov.in or in the Voter Helpline app, then track your reference number.",
      ],
    };
  }

  if (input.situation === "registered") {
    return {
      status: "ready",
      headline: "You are eligible. Confirm your name is on the current roll before polling day.",
      form: null,
      actions: [
        "Search for your name at electoralsearch.eci.gov.in using your EPIC number.",
        "Note your polling station and part / serial number from the result.",
        "Carry your EPIC or another ECI-approved photo ID on polling day.",
      ],
    };
  }

  return {
    status: "apply",
    headline: `You are eligible. Apply with ${option.form}: ${option.label}.`,
    form: option.form,
    actions: [
      "Apply online at voters.eci.gov.in or in the Voter Helpline app (you can also ask your Booth Level Officer).",
      "Upload a photo, proof of age and proof of address; keep the reference number to track status.",
      "After approval, check your name at electoralsearch.eci.gov.in and download your e-EPIC.",
    ],
  };
}
