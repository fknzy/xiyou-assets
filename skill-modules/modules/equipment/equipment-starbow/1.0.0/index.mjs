import definition from "./definition.json" with {type:"json"};
import {createStarbowDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createStarbowDescriptor(definition),hostRequirements:[]});
