// Leave the impact and crouch to finish before he stands and greets us.
// Offsets in seconds from the first toe reaching the courtyard.
export const recovery={
 gather:.566,stand:1.55,raise:1.763,join:2.859,call:2.881,
 bow:3.817,low:4.473,lift:4.734,upright:5.391,open:5.24,release:6.182,
 turn:5.901
}
export const contact=75.372
// Seconds from the first camera move. Score, subtitles and performances
// use the same timeline. The four lines of the mantra have their own space.
export const narration=[[0.46,"taleOnce"],
 [3.076,"taleStars"],
 [6.067,"taleApsara"],
 [9.33,"taleCurse"],
 [12.642,"taleVows"],
 [16.961,"taleMiss"],
 [18.363,"taleDaily"],
 [20.643,"talePrayers"],
 [25.731,"taleFruit"],
 [29.857,"talePause"],
 [31.533,"taleBreath"],
 [34.31,"taleGod"],
 [53.119,"taleGift"],
 [56.912,"taleTaste"],
 [58.986,"taleBorn"],
 [62.521,"taleArms"],
 [64.019,"taleAllsky"],
 [67.691,"taleHeart"],
 [69.571,"talePutra"],
 [contact+recovery.call,"taleJai"]]
export const revelation=35.946
export const breach=73.972
export const letGo=74.274
export const home=contact+6.526
export const finalBow=home+2.588
