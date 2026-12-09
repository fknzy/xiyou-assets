import definition from "./definition.json" with {type:"json"};
import {createSunbladeDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createSunbladeDescriptor(definition),hostRequirements:[]});
