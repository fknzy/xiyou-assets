import definition from "./definition.json" with {type:"json"};
import {createSpiritorbDescriptor} from "./implementation.mjs";
export const descriptor=Object.freeze({...createSpiritorbDescriptor(definition),hostRequirements:["getEnergy", "spendEnergy", "gainEnergy"]});
