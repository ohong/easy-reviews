import { ratingBranch, type InterviewAnswers, type QuestionSet } from "./types";

const positive = {
  friendly: ["Friendly staff", "the staff were friendly"],
  fast: ["Quick service", "the service was quick"],
  value: ["Good value", "I got good value for my money"],
  atmosphere: ["Welcoming space", "the space felt welcoming"],
  quality: ["Great quality", "the quality stood out"],
  clean: ["Very clean", "everything was clean"],
  coffee: ["Great coffee", "the coffee was excellent"],
  food: ["Delicious food", "the food was delicious"],
};

const negative = {
  slow: ["Long wait", "I had to wait a long time"],
  price: ["Too expensive", "it felt overpriced"],
  service: ["Unhelpful staff", "the staff weren’t helpful"],
  loud: ["Too noisy", "it was too loud for me"],
  disappointing: ["Poor quality", "the quality fell short"],
  messy: ["Needs cleaning", "the space could use a good cleaning"],
};

const details: Record<string, string[]> = { ...positive, ...negative };

export function quickQuestions(name: string, rating: number, category = ""): QuestionSet {
  const branch = ratingBranch(rating);
  const good = ["friendly", "fast", "value", "atmosphere", "quality", "clean"];
  if (/caf[eé]|coffee|espresso/i.test(name + " " + category)) good.unshift("coffee");
  if (/restaurant|bistro|pizza|diner|bakery/i.test(name + " " + category)) good.unshift("food");
  const bad = Object.keys(negative);
  const mixed = [good[0], "quality", "atmosphere", "clean", "slow", "price", "loud", "service"];
  const ids = branch === "negative" ? bad : branch === "mixed" ? mixed : good;
  return {
    businessName: name,
    category,
    questions: [
      { id: "rating", type: "rating", prompt: "How was your visit?" },
      {
        id: "details",
        type: "multi",
        optional: true,
        prompt: branch === "negative" ? "What went wrong?" : "What stood out?",
        options: ids.map((id) => ({ id, label: details[id][0] })),
      },
    ],
  };
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function quickDraft(
  name: string,
  rating: number,
  answers: InterviewAnswers,
  alternate = false,
) {
  const picked = answers.find((a) => a.questionId === "details")?.value;
  const ids = Array.isArray(picked) ? picked : [];
  const note = String(answers.find((a) => a.questionId === "note")?.value ?? "").trim();
  const intro = [
    `I had a really poor experience at ${name}.`,
    `I was disappointed with my visit to ${name}.`,
    `I left ${name} with mixed feelings.`,
    `I enjoyed my visit to ${name}.`,
    `I loved my visit to ${name}.`,
  ];
  const closing = [
    `My experience at ${name} was terrible.`,
    `I expected more from ${name}.`,
    `Overall, my experience at ${name} was a mixed bag.`,
    `Overall, I had a good experience at ${name}.`,
    `I had a great time at ${name}.`,
  ];
  const list = new Intl.ListFormat("en");
  const good = list.format(ids.filter((id) => id in positive).map((id) => details[id][1]));
  const bad = list.format(ids.filter((id) => id in negative).map((id) => details[id][1]));
  const combined = [good, bad].filter(Boolean).join(", but ");
  const fact = combined && capitalize(combined) + ".";
  const extra = note && (/[.!?…]$/.test(note) ? note : note + ".");
  const parts = alternate ? [fact, extra, closing[rating - 1]] : [intro[rating - 1], fact, extra];
  return parts.filter(Boolean).join(" ");
}
