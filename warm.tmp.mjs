const { JOURNEY, TIMELINE } = await import("file:///" + process.cwd().replace(/\\/g,"/") + "/public/js/content.js");
const qs = [...JOURNEY.map(j => j.ask), ...TIMELINE.map(t => `Explain the "${t.title}" stage of an Indian election simply for a first-time voter.`),
 "I'm turning 18 next month. How do I register?","My name is missing from the voter list. What now?","Can I vote without my voter ID card?","What is VVPAT and how do I know my vote counted?",
 "Walk me through filling Form 6 step by step.","Walk me through filling Form 8 step by step.","Walk me through filling Form 6A step by step.","What should I check before polling day?"];
for (const q of qs) {
  const r = await fetch("https://votewise.shamedihh.workers.dev/api/ask",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question:q,language:"English"})});
  console.log(r.status, q.slice(0,50));
  await new Promise(r => setTimeout(r, 5500));
}
