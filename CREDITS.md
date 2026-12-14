# Hanuman • Child of the Wind

An independent playable telling of the childhood of Hanuman in Anjaneri.
The mango errand, race and rescue are
dramatic inventions. The leap for the sun draws on the Ramayana tradition.

## The cast

Bhavesh Yeole provided the Bal Hanuman portrait for art direction. No part of
the photograph or illustration is embedded in the game. The faces, expressions,
hair, tails, cloth work, ornaments, butterfly, player motion and performances
were designed here. Some body and costume geometry was adapted with the
owner's permission from Hanuman • Heart of the Wind, © 2026 Bhavesh Yeole.
That work remains the owner's property.

The playable Bal Hanuman incorporates Bhavesh's separate Blender study of
this game's sculpt, rig, character materials and expression set. The study
contributes a revised face, groom, clothing, tail and ornament meshes, five
original dye maps, pose correctives and a working Three.js rig adapter.
This chapter adjusts the cheek and muzzle forms and the expression normals,
uses the valley light field, and drives the entire figure from player movement.
The compact hanuman.silk model and the five bal-*.webp maps are derived
from that study. The three other cast .silk files contain refitted neutral
meshes, fabric, jewellery, skin weights and rest joints.
The three young langurs use the smaller child base. Their underlying hm08
bodies, targets and rig data are by the MakeHuman team and community, from
MPFB 2.0.18, released under CC0 1.0. See the [asset licence, sections C and D](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md)
and [MakeHuman licence](http://static.makehumancommunity.org/about/license.html).
The .shade files are indirect lighting bakes generated on these new characters.

The three forest rakshasas use an adapted Vindhya figure for the skinned
torso, legs and arms, with the owner's permission. The three beast masks,
ears, expressive lids, jaws, wings, fangs, crests and tails were drawn
and modelled for this chapter. The wind takes the form of a golden gada
based on Bhavesh Yeole's original Astra artwork.

The forest encounters and their powers are fictional scenes. They draw
on the tradition of shape-changing rakshasas, including
[Maricha’s transformation in the Aranya Kanda](https://www.valmikiramayan.net/utf8/aranya/sarga42/aranyasans42.htm).
The account of young Hanuman leaping for the sun appears in
[the Kishkindha Kanda](https://www.valmikiramayan.net/utf8/kish/sarga66/kishkindhasans66.htm).

The original production rigs and their coat maps come from the owner's
library. The pond animals combine these rigs with new transfers from
the CC0 source meshes. Source URLs and checksums are recorded in
`source/forest/wildlife.json` and `source/forest/sculpts/origins.json`.
`tools/pool-art.mjs` collects the four rigs, then `tools/wild-detail.mjs`
fits the high-resolution pond meshes. The smallest frogs have a new
hand-fitted iris, lid motion, skin pattern and shading.

- CDmir's [Deer Female](https://opengameart.org/content/deer-female) provided the CC0 base for the chital doe and fawn.
- Mint's [White Stork](https://mint.gg/free-3d-models/white-stork) and [Barn Swallow](https://mint.gg/free-3d-models/barn-swallow) provided the donor geometry for the sarus crane and bronzed drongo. [Mint's CC0 licence](https://github.com/mintdotgg/free-3d-models/blob/main/LICENSE).
- Indian peacock • adapted from Bhavesh Yeole’s original production model.
- Mint's [Green Tree Frog](https://mint.gg/free-3d-models/green-tree-frog), [Softshell Turtle](https://mint.gg/free-3d-models/softshell-turtle) and [Goldfish](https://mint.gg/free-3d-models/goldfish) are CC0 donors for the frog, flapshell and golden pond fish. The latter is a visual interpretation.
- rubberduck's [Vampire Bat (Animated)](https://opengameart.org/content/vampire-bat-animated), CC0, provided the bat rig and mesh.

The Indian giant flying squirrel, its rig and its fur are original to this game. The scale, gliding folds and nocturnal behaviour draw on the [Handbook of Melghat](https://magicalmelghat.in/public/website/pdf/Handbook_of_Melghat.pdf#page=114). The offering imagines a meeting with a wild animal and takes inspiration from a [study of the species’ diet](https://www.academia.edu/5753012/Food_Habits_of_Indian_Giant_Flying_Squirrel_Petaurista_philippensis_Elliot_in_Tropical_Deciduous_Forest_Rajasthan_India). Reference photographs were used for observation only.

The pool calls use EZduzziteh's [Ribbit Frog Sounds](https://opengameart.org/content/ribbit-frog-sounds) and the wing foley uses AntumDeluge's [Large Wings Flap](https://opengameart.org/content/large-wings-flap), which credits [dave.des](https://freesound.org/s/127197/). Both packs are CC0. Edited, layered and timed to the animal animation.

## Roots and branches

The branch modelling, bark colonies, maidenhair fronds and leaf paintings
are original. The climbing and pressure animation uses the game skeleton.
The artists' reference material included the [Forest Development Corporation
of Maharashtra](https://www.fdcm.co.in/bamboo), the India Biodiversity Portal
entries for [bamboo](https://indiabiodiversity.org/species/show/33101) and
[banyan](https://indiabiodiversity.org/species/show/31316), [JLR Explore's
forest canopy field report](https://jlrexplore.com/explore/from-the-field/the-enchanting-forest-canopy),
[Sanctuary Nature Foundation on epiphytes](https://www.sanctuarynaturefoundation.org/article/epiphytes%3A-plants-of-the-enchanted-forest-canopy)
and the [Missouri Department of Conservation's maidenhair fern field guide](https://mdc.mo.gov/discover-nature/field-guide/maidenhair-ferns).
These references informed the form of the plants. The game contains no
photographs from these pages.

## Motion references

To study the timing of the arm swing, the artists measured joint and foot
motion in three recordings from the [Carnegie Mellon Graphics Lab](https://mocap.cs.cmu.edu/)
([16, trials 15 and 35](https://mocap.cs.cmu.edu/search.php?subjectnumber=16)
and [09, trial 02](https://mocap.cs.cmu.edu/search.php?subjectnumber=09)).
The data used in this project was obtained from mocap.cs.cmu.edu.
The database was created with funding from NSF EIA-0196217.
The collection allows use in commercial projects and restricts resale
of the recordings. The game uses its own procedural animation. No motion
files or converted clips form part of the build.

## Dialogue and sound

The dialogue is in English. Hanuman’s call “जय श्री राम” is in Hindi.

Audio processing used the unmodified
[Mimi audio codec by Kyutai](https://huggingface.co/kyutai/moshiko-pytorch-bf16/tree/2bfc9ae6e89079a5cc7ed2a68436010d91a3d289)
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Dialogue timing, dynamics, levels and tone were edited for this chapter.

## Kathā

The eight optional stories are original dramatic passages. Anjana,
Hanuman, Kesari and Pilu share the same voices heard
on the journey. Their memory paintings were drawn here with custom
paths, ornament, pigment colours and paper grain.

Visual studies included [a Rāgamālā folio](https://www.chiswickauctions.co.uk/auction/lot/115-an-illustration-to-a-ragamala-series/?lot=154693&sd=1),
[a forest scene with peacocks](https://www.plakasauctions.com/auction-lot/ragamala-series-a-forest-dweller-catching-peacoc_E5D4D90818),
[a Bārahmāsā painting of late summer rain](https://www.plakasauctions.com/auction-lot/barahmasa-twelve-months-illustration-depicting_0B77588643)
and [a Bundi night scene](https://onlineonly.christies.com/s/indian-art-online/two-ladies-visiting-shrine-night-27/33816).
No images from these collections are distributed with the game.

## The shadow theatre

Anjana tells her own story in the prologue. This is a dramatic adaptation of
several traditions. Her heavenly life, transformation, marriage to Kesari,
the mountain cave and Vayu's blessing draw on [Kishkindha Kanda 4.66.8–20](https://www.valmikiramayan.net/utf8/kish/sarga66/kishkindhasans66.htm).
The fruit that Vayu brings during her penance and the radiance of Shiva
inside it come from the account in [Tirumala Tirupati Devasthanams, *Anjanadri*, p. 148](https://ebooks.tirumala.org/downloads/ANJANADRI%20-BIRTH%20PLACE%20OF%20ANJANEYA%20SWAMY%20TIRUMALA.pdf#page=148).
For another telling of the connection to Shiva see [Shiva Purana, Shatarudra 20](https://www.wisdomlib.org/hinduism/book/shiva-purana-english/d/doc226416.html).
The family dialogue, the image of the sky held in Anjana's arms, and the
little boy's invocation on breaking through the screen are written for this
game. No prophecy or later episode is part of the telling.

The original cut figures, illuminated perforations and translucent colour
are inspired by the shadow theatre of Andhra Pradesh, Tholu Bommalata.
Performance references include [Sahapedia](https://www.sahapedia.org/tholu-bommalata-show-adishakti-theatre)
and the [Centre for Cultural Resources and Training](https://ccrtindia.gov.in/wp-content/uploads/2022/11/Traditional%20_Puppets.pdf#page=33).
No contemporary puppet, recording of a stage show or artwork from these
references is reproduced in the game.

## Music and prayers

The score is original to this chapter. The melody that Anjana hums returns
in the bowed strings, the rescue of the fawn and the leap. Some turns in
the melody draw on [Megh](https://ragajunglism.org/ragas/megh/) in the rain
and [Ahir Bhairav](https://ragajunglism.org/ragas/ahir-bhairav/) at dawn.
The arrangements take liberties with harmony and timing.

The following performances are released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
The two mantra recordings retain the words, order and native tempo of the
verse. Editing includes choosing a complete recitation, equalisation, level adjustment,
reverberation and scoring around the voice. The archive at
`source/audio/prayer` records the source pages, audio hashes and licences.

- afleetingspeck • [Mahamrityunjay mantra](https://freesound.org/people/afleetingspeck/sounds/256992/), sung during Shiva's appearance. [Rig Veda 7.59.12](https://vedapath.app/en/rig-veda/mandala-7/59/12).
- Wilfredor, Wilfredo R. Rodríguez H. • [Gayatri mantra](https://commons.wikimedia.org/wiki/File:Gayatri_mantra.ogg), heard from the sanctuary in response to a prayer. [Rig Veda 3.62.10](https://www.wisdomlib.org/hinduism/book/rig-veda-english-translation/d/doc832206.html).
- ajaysm • [Mridangam Jati](https://freesound.org/people/ajaysm/sounds/194579/) and [Mridangam-Khanda](https://freesound.org/people/ajaysm/sounds/176276/).
- grololo • [Percussions tribales Bengali](https://freesound.org/people/grololo/sounds/34867/) and [Shiva Bells](https://freesound.org/people/grololo/sounds/34870/), the latter recorded at an outdoor temple in Assam.
- makbulchowdhury • [Dhol outside](https://freesound.org/people/makbulchowdhury/sounds/172446/).
- rsn267 • [Shankh Sound](https://freesound.org/people/rsn267/sounds/746592/).
- barryshamir • [Bells at a Hindu temple 1](https://freesound.org/people/barryshamir/sounds/876447/), recorded at Shree Kote Mahaganapathi temple in Madikeri.
- bashrambali • [Indian Ghungroo Anklet](https://freesound.org/people/bashrambali/sounds/700521/).
- drotzruhn • [Humming C D A for alexggqs](https://freesound.org/people/drotzruhn/sounds/439504/). Individual unaccompanied notes shape the lullaby.
- Shane Vincent, ShangusBurger, GameSoundCon 2024 Walla Session • [Crowd singing the vowel ä on F](https://freesound.org/people/ShangusBurger/sounds/763909/). A wordless chord is built from the group recording.

The orchestral parts use the [Versilian Community Sample Library](https://github.com/sgossner/VCSL)
and [Versilian Studios Chamber Orchestra Community Edition](https://github.com/sgossner/VSCO-2-CE).
Credits include Sam Gossner, Simon Dalzell and Elan Hickler. The sampled
performances are CC0. The game contains edited takes and completed cues.

## Forest and contact recordings

All field and contact recordings listed here are CC0. They are edited and
mixed for a fictional forest. They do not document the soundscape of Anjaneri.

- Rudmer_Rotteveel • [Cloth Rip Fast](https://freesound.org/people/Rudmer_Rotteveel/sounds/591195/) and [Cloth Rip Uneven Long](https://freesound.org/people/Rudmer_Rotteveel/sounds/591525/). ChristopherJngs • [Cloth tearing, close microphone](https://freesound.org/people/ChristopherJngs/sounds/719004/). Layered for the breaking screen.
- sheepfilms • [Basket Creak](https://freesound.org/people/sheepfilms/sounds/202965/). Anthousai • [Apple bite](https://freesound.org/people/Anthousai/sounds/398756/). AardsReal • [Biting Food](https://freesound.org/people/AardsReal/sounds/867611/). Short edited contact sounds for the basket and fruit.
- Thimras • [Park Ambiences](https://opengameart.org/content/park-ambiences). The Australian park birds, river and wind form the Canopy, Calls, Rapids, Current and Ridge beds, with additional edits for passing air and shore.
- Kresiek The Furry • [AMB Rain Loop 2](https://opengameart.org/content/amb-rain-loop-2). A 58-second section from the field recording supplies the rain during the flood. Filtered, levelled and crossfaded for the game.
- syncopika • [Cricket Sounds](https://opengameart.org/content/cricket-sounds). The night chorus uses a lower-pitched edit.
- TinyWorlds • [Different steps on wood, stone, leaves, gravel and mud](https://opengameart.org/node/5701). Stone, mud, wood, leaves and gravel.
- peludo • [Water Splash and Sand Footsteps](https://opengameart.org/content/water-splash-and-sand-footsteps). Splashes and short ripple edits.
- qubodup • [20 Rustles of dry leaves](https://lpc.opengameart.org/content/20-rustles-dry-leaves). Foliage and wing accents.

The calls of the forest rakshasas mix these CC0 performances with
rustling leaves, recorded wind, low strings and hand drums.

- rubberduck • [80 CC0 Creature SFX](https://opengameart.org/content/80-cc0-creature-sfx). Breaths, barks, grunts, howls, roars and creature voices.
- Darsycho • [Monster snarls](https://opengameart.org/content/monster-snarls). Short growl edits.
- fvcalderan • [Boar](https://opengameart.org/content/boar-0) and [Crow](https://opengameart.org/content/crow). The performer made both calls with their own voice.
- IgnasD • [Crows singing](https://opengameart.org/content/crows-singing). Pitched, filtered crow calls.

### The forest encounters

The following outdoor and studio recordings are CC0. The game uses short edited layers and original combinations. Source pages, original file checksums and the selected audio are recorded in `source/audio/voices/`.

- Jackal • [Evil Laugh_1.wav by NinjaSharkStudios](https://freesound.org/people/NinjaSharkStudios/sounds/646307/).
- Vulture • [muahaha Evil Laughter by ManuelGraf](https://freesound.org/people/ManuelGraf/sounds/332627/).
- Boar • [Evil Monster Laughter by maarten.tepaske](https://freesound.org/people/maarten.tepaske/sounds/444903/) and [Evil Laugh by ckvoiceover](https://freesound.org/people/ckvoiceover/sounds/401332/).
- Physical contact • [Large duffel bag drop by vintage2005](https://freesound.org/people/vintage2005/sounds/438988/), [7 Thump.wav by numar](https://freesound.org/people/numar/sounds/118401/), [Soft Punch 1_3 by Joao_Janz](https://freesound.org/people/Joao_Janz/sounds/483996/) and [FXSaSc Wood Tree Trunk Impact Ground Forest 5 Variants by Profispiesser](https://freesound.org/people/Profispiesser/sounds/550918/).

## The valley

The clay diya, marigolds, urns and tiered oil lamps are original Astra
artwork by Bhavesh Yeole, used with the owner's permission. The models
retain the original geometry and maps from the clay-diya and shrine-kit
collections. The flames, oil surfaces, petals and moving light were made
for this chapter.

The temple, toranas, Surya murti and chariot were created for Child of the
Wind. References for the proportions, forms and iconography include the
[Mukteswara temple](https://odishatourism.gov.in/en/places/mukteswara-temple)
in Bhubaneswar and the [Asian Art Museum's Surya](https://searchcollection.asianart.org/objects/10795/surya-the-hindu-sun-god).
The setting and arrangement are an interpretation. All geometry, pigment
and detail on the sculpture are original. No reference photos ship.

Structures, trees, ground, stone silhouettes, handholds, ornaments, plants,
clouds, water, rain, wind and atmospheric effects were made for this chapter.
The scanned colour and normal maps were adapted from the following CC0 sources.

| Source | Artist | Use |
| --- | --- | --- |
| [Forest Ground 01](https://polyhaven.com/a/forrest_ground_01) | Rob Tuytel | Earth and grass |
| [Red Laterite Soil Stones](https://polyhaven.com/a/red_laterite_soil_stones) | Amal Kumar | Village paths |
| [Ganges River Pebbles](https://polyhaven.com/a/ganges_river_pebbles) | Amal Kumar | River bed |
| [Rock Face 03](https://polyhaven.com/a/rock_face_03) | Dario Barresi, Rico Cilliers | Stone crowns |
| [Rock Wall 02](https://polyhaven.com/a/rock_wall_02) | Rob Tuytel | Stone walls |
| [Cliff Side](https://polyhaven.com/a/cliff_side) | James Ray Cock, Jenelle van Heerden, Dario Barresi | Gorge and ridges |
| [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) | Rob Tuytel | Aerial roots |
| [Japanese Camphor Bark](https://polyhaven.com/a/japanese_camphor_bark) | Charlotte Baglioni | Living wood |
| [Plastered Wall 02](https://polyhaven.com/a/plastered_wall_02) | Charlotte Baglioni | Plaster |
| [Reed Roof 03](https://polyhaven.com/a/reed_roof_03) | Rob Tuytel | Thatch |
| [Clay Roof Tiles 03](https://polyhaven.com/a/clay_roof_tiles_03) | Amal Kumar | Rooftiles |
| [Dark Wooden Planks](https://polyhaven.com/a/dark_wooden_planks) | Amal Kumar | Carved timber |
| [Rock Boulder Cracked](https://polyhaven.com/a/rock_boulder_cracked) | Dario Barresi, Dimitrios Savva | Weathered stone |
| [Fabric 061](https://ambientcg.com/a/Fabric061) | ambientCG | Woven cloth |
| [Wicker 010 A](https://ambientcg.com/a/Wicker010A) | ambientCG | Baskets |

See [Poly Haven's licence](https://polyhaven.com/license), [ambientCG's licence](https://docs.ambientcg.com/license/)
and the [included CC0 dedication](art/licences/CC0-1.0.txt).

## Software and typography

- [Three.js](https://threejs.org/) 0.187.0 and loaders • © 2010–2026 three.js authors. [MIT licence](art/licences/three.txt).
- [Google Draco](https://github.com/google/draco) • the unmodified glTF decoder and JavaScript wrapper supplied with Three.js. [Apache 2.0 and included notices](art/licences/Draco-Apache-2.0.txt).
- [DM Sans](https://github.com/googlefonts/dm-fonts) • © 2014 The DM Sans Project Authors. [SIL Open Font License 1.1](art/fonts/OFL-DM-Sans.txt). The title lettering and interface icons were drawn for this game.

The release contains local copies of the notices above. Third-party terms
apply to the credited components. They do not grant rights to the owner's
characters, artwork or the rest of the game.

