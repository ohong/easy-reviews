export interface PlaceSuggestion {
  placeId: string;
  mainText: string;
  secondaryText: string | null;
  fullText: string;
  category?: string;
}

type Prediction = {
  placeId?: string;
  types?: string[];
  text?: { text?: string };
  structuredFormat?: {
    mainText?: { text?: string };
    secondaryText?: { text?: string };
  };
};

export type Predictions = { suggestions?: Array<{ placePrediction?: Prediction }> };

export function suggestionsFrom(data: Predictions): PlaceSuggestion[] {
  return (data.suggestions ?? []).flatMap(({ placePrediction: place }) => {
    if (!place?.placeId) return [];
    const mainText = place.structuredFormat?.mainText?.text || place.text?.text;
    if (!mainText) return [];
    const types = place.types ?? [];
    return [
      {
        placeId: place.placeId,
        mainText,
        secondaryText: place.structuredFormat?.secondaryText?.text ?? null,
        fullText: place.text?.text ?? mainText,
        category: types.find((type) => /restaurant|cafe|coffee_shop|bakery/.test(type)) ?? types[0],
      },
    ];
  });
}
