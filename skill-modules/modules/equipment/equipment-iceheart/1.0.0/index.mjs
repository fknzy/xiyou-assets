import definition from "./definition.json" with {type:"json"};
import {createIceheartDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createIceheartDescriptor(definition),hostRequirements:[]});
