import { collectionSchema } from "./source";
import data from "./sources.json";

export const library = collectionSchema.parse(data);
