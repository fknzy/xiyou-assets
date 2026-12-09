import definition from "./definition.json" with {type:"json"};
import {createSoulpendantDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createSoulpendantDescriptor(definition),hostRequirements:[]});
