// Generated from the posed fingertips by tools/fig-hand.py.
import {V,Q} from '../math.js'
const at=V(-0.0032695,-0.0838665,0.0760626)
const fingers={
 index:[Q().set(0.0754224,-0.0210987,-0.0032526,0.9969231).normalize(),Q().set(0.1186612,0.1043201,0.0881858,0.9834938).normalize(),Q().set(0.1886604,0.171062,0.134046,0.9576934).normalize()],
 middle:[Q().set(-0.0584883,-0.0044109,-0.0252932,0.9979579).normalize(),Q().set(0.1121691,0.1198518,0.1523426,0.9746001).normalize(),Q().set(0.2412405,0.2222515,0.2706513,0.9050719).normalize()],
 ring:[Q().set(-0.0667957,0.0386935,0.0174682,0.9968631).normalize(),Q().set(0.1387442,0.0642411,0.138513,0.9784872).normalize(),Q().set(0.1408318,0.1610632,0.322267,0.9221546).normalize()],
 pinky:[Q().set(-0.0687118,0.0749136,0.1134078,0.9883346).normalize(),Q().set(0.171922,0.0522406,0.1547761,0.9714721).normalize(),Q().set(0.0509391,0.1079377,0.2754086,0.9538893).normalize()],
 thumb:[Q().set(0.1322798,0.1657442,-0.0653723,0.9750679).normalize(),Q().set(0.1322988,-0.0404528,-0.0681919,0.9880336).normalize(),Q().set(-0.0307592,-0.1984347,-0.1006436,0.9744477).normalize()],
}
const other=Object.fromEntries(Object.entries(fingers).map(([k,b])=>[k,b.map(q=>Q().set(q.x,-q.y,-q.z,q.w))]))
export const figHands={R:{at,fingers},L:{at:V(-at.x,at.y,at.z),fingers:other}}
