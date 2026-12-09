import definition from "./definition.json" with {type:"json"};
import {createFrostpendantDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createFrostpendantDescriptor(definition),hostRequirements:[]});
