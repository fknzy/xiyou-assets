import definition from "./definition.json" with {type:"json"};
import {createThunderdrumDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createThunderdrumDescriptor(definition),hostRequirements:[]});
