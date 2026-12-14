// Generated from the posed fingertips by tools/screen-hand.py.
import {V,Q} from '../math.js'
export const radius=0.00827
const at=V(0.0005532,-0.0566258,0.0510508)
const fingers={
 index:[Q().set(0.2688316,0.1523108,0.1361002,0.9412798).normalize(),Q().set(0.2348667,0.2980444,0.2559298,0.8891047).normalize(),Q().set(0.2568273,0.1846608,0.1466255,0.9372519).normalize()],
 middle:[Q().set(0.1041529,0.1698742,0.2300215,0.9525676).normalize(),Q().set(0.3006276,0.269935,0.3491696,0.8454814).normalize(),Q().set(0.2434739,0.2187775,0.2681002,0.906079).normalize()],
 ring:[Q().set(0.0624927,0.1595426,0.2893437,0.9417648).normalize(),Q().set(0.2111668,0.1136752,0.2346466,0.9420337).normalize(),Q().set(0.3022004,0.1669639,0.4195631,0.8395027).normalize()],
 pinky:[Q().set(-0.0145931,0.1114384,0.2311022,0.9664162).normalize(),Q().set(0.1601297,0.0621871,0.1748693,0.9694906).normalize(),Q().set(0.1577796,0.1084041,0.3514964,0.9164084).normalize()],
 thumb:[Q().set(-0.0926966,0.0782009,0.114657,0.9859745).normalize(),Q().set(0.4779944,0.3479312,-0.0473245,0.8051246).normalize(),Q().set(0.037782,-0.4655361,-0.2640689,0.8438698).normalize()],
}
const other=Object.fromEntries(Object.entries(fingers).map(([k,b])=>[k,b.map(q=>Q().set(q.x,-q.y,-q.z,q.w))]))
export const clothHands={R:{at,fingers},L:{at:V(-at.x,at.y,at.z),fingers:other}}
