// Only preloaded by the local browser checks, before the standalone server boots.
import { validQuestionSet } from "./fixtures.ts";

const places = ["East", "West"].map((branch, index) => ({
  id: "ChIJBlueBottleCoffee-" + branch,
  displayName: { text: validQuestionSet.businessName },
  formattedAddress: `${index + 1} ${branch} Street`,
  primaryTypeDisplayName: { text: validQuestionSet.category },
}));

globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.origin === "https://places.googleapis.com") {
    if (url.pathname === "/v1/places:searchText") return Response.json({ places });
    if (url.pathname === "/v1/places:autocomplete") {
      const suggestions = places.map(({ id, displayName, formattedAddress }) => ({
        placePrediction: {
          placeId: id,
          structuredFormat: { mainText: displayName, secondaryText: { text: formattedAddress } },
        },
      }));
      return Response.json({ suggestions });
    }
    const place = places.find((p) => url.pathname === "/v1/places/" + p.id);
    if (place) return Response.json(place);
  }
  if (url.href === "https://api.anthropic.com/v1/messages") {
    const { tool_choice, messages } = await request.json();
    const name = tool_choice.name;
    const toolResponse = (input) => Response.json({ content: [{ type: "tool_use", name, input }] });
    if (name === "emit_questions")
      return toolResponse({ questions: validQuestionSet.questions.slice(1) });
    if (name === "emit_review") {
      const review = messages[0].content.includes("earlier draft")
        ? "The quiet patio was one of the highlights of my visit to Blue Bottle Coffee. I really liked my latte and the service stood out to me, too. Overall, I had a great time there and loved the coffee I ordered."
        : "I loved my latte at Blue Bottle Coffee. What stood out most to me was the coffee and the service. The patio was quiet, and that was one of the things I liked about my visit. On the whole, it was a great experience.";
      return toolResponse({ review });
    }
  }
  throw new Error("Unexpected request in browser fixture: " + url.origin + url.pathname);
};
