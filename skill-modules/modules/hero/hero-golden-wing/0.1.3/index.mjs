import definition from "./definition.json" with {type:"json"};
import {createLegacyHeroDescriptor} from "./implementation.mjs";
export const descriptor=createLegacyHeroDescriptor(definition);
