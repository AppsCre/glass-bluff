#!/bin/sh
set -eu
node --experimental-strip-types --input-type=module -e "import {CENTER_PIECE,SLOT_PIECES} from './apps/client/src/house/mirror-shape.ts';console.log(JSON.stringify([CENTER_PIECE,...SLOT_PIECES]))" > atelier/outlines.json
blender -b --factory-startup -t 4 --python-exit-code 1 --python atelier/glass.py -- "${1:-finish}"
