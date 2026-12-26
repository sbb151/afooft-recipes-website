// The grocery table behind the shopping list (read by groceries.js).
//
// "@ Aisle | base unit | flags" starts a section. Each line after it is one thing to buy:
//
//   Name : other names ; conversions ; package sizes ; options
//
// * Other names: any wording a recipe might use. Plurals, accents and "chili/chile" are handled in code.
// * Conversions: how much of the base unit one cup, pound, ounce, clove, stalk, slice... is.
//   Base "ea" is sold by the piece, "oz" by weight, "floz" by volume, "head" and "bunch" as themselves.
//   "ea" under an "oz" section is the weight of one typical piece.
// * Package sizes: the usual US sizes in base units, smallest first: "6 can, 12 can". Text in brackets
//   replaces the printed size, and "x1" means suggest at most one of that size.
//   No sizes means it is sold loose, so the list just says how much.
// * Options: pantry = most kitchens have it; bone=12 is the weight of a bone-in piece; key= sets the id.
(function (root) {
  const TABLE = `
@ Produce | ea
Yellow onions : onion, spanish onion, cooking onion, brown onion ; cup 1 lb 2 slice .1
Red onions : purple onion ; cup 1 lb 2 slice .1
White onions : ; cup 1 lb 2 slice .1
Sweet onions : vidalia onion, vidalia, walla walla onion, maui onion ; cup .8 lb 1.6 slice .1
Shallots : eschalot, eschallot ; cup 6 lb 10 clove .5 bulb 1
Leeks : ; cup 1 lb 2 stalk 1 bunch 3
Carrots : ; cup 2 lb 6.5 stick .15 bunch 7
Red bell peppers : red pepper, red capsicum, sweet red pepper ; cup 1 lb 2.7
Green bell peppers : green pepper, green capsicum ; cup 1 lb 2.7
Yellow bell peppers : yellow pepper ; cup 1 lb 2.7
Orange bell peppers : orange pepper ; cup 1 lb 2.7
Bell peppers, any color : bell pepper, capsicum, sweet pepper, mini pepper ; cup 1 lb 2.7
Jalapeños : jalapeno pepper, jalapeno chile, green jalapeno ; cup 6 lb 18 slice .08
Serrano chiles : serrano, serrano pepper ; cup 12 lb 40
Fresno chiles : fresno, fresno pepper, red fresno chile, red jalapeno ; cup 6 lb 18
Poblano chiles : poblano, poblano pepper ; cup 1.5 lb 4
Anaheim or Cubanelle peppers : anaheim pepper, cubanelle pepper, anaheim, cubanelle, anaheim chile, cubanelle ; cup 1.5 lb 5
Habanero chiles : habanero, habanero pepper, scotch bonnet, scotch bonnet pepper ; cup 12 lb 40
Thai chiles : birds eye chile, bird chile, thai bird chile, thai red chile ; cup 40 lb 200
Fresh hot chiles : red chile, red chile pepper, hot red pepper, fresh chile, hot chile, chile, chile pepper, hot pepper, green chile pepper, long red chile, fresh green chile ; cup 6 lb 18
Cucumbers : cuke, kirby cucumber ; cup .6 lb 1.6 slice .04
English cucumbers : hothouse cucumber, seedless cucumber, european cucumber ; cup .45 lb 1.2 slice .03
Persian cucumbers : mini cucumber, baby cucumber ; cup 1.5 lb 5
Zucchini : courgette, zucchini squash, zucchinis ; cup .8 lb 2.4
Yellow squash : summer squash, yellow summer squash ; cup .8 lb 2.4
Eggplants : aubergine, globe eggplant, italian eggplant ; cup .2 lb 1
Japanese eggplants : chinese eggplant, asian eggplant ; cup .5 lb 3
Butternut squash : butternut, honeynut squash, honey nut squash ; cup .22 lb .45
Acorn squash : ; cup .5 lb .65
Delicata squash : delicata ; cup .5 lb 1
Spaghetti squash : ; cup .2 lb .33
Kabocha squash : kabocha, red kuri squash, winter squash, squash ; cup .22 lb .45
Avocados : hass avocado ; cup 1 lb 2.3 slice .1
Fennel bulbs : fennel, fennel frond, bulb fennel, fennel bulb frond ; cup .4 lb 1.3 bulb 1 head 1
Celery root : celeriac ; cup .3 lb 1
Beets : red beet, golden beet, beetroot ; cup 1.5 lb 3 bunch 4
Turnips : ; cup 1 lb 3
Rutabaga : swede ; cup .3 lb .7
Parsnips : ; cup 1.3 lb 4
Artichokes : globe artichoke ; lb 1.6
Baby artichokes : ; lb 8
Corn on the cob : corn, ear corn, sweet corn, corn kernel, fresh corn kernel, fresh corn, ear of corn, corn cob ; cup 1.33 ear 1 lb 3.5
Portobello mushrooms : portobello, portabella mushroom, portobello cap, portobello mushroom cap ; cup .8 lb 5
Endive : belgian endive ; cup 1.3 lb 4 head 1
Jicama : ; cup .25 lb 1
Kohlrabi : ; cup .7 lb 2.5
Daikon : daikon radish ; cup .25 lb 1
Plantains : ; lb 1.7
Lemons : lemon juice, lemon zest, lemon peel, lemon rind, lemon wedge, lemon slice ; lb 4 slice .12 wedge 1/6 strip .15 cup 1.5 juice.cup 16/3 zest.cup 16 ; ; parts=juice/zest
Meyer lemons : meyer lemon juice, meyer lemon zest ; lb 4 slice .12 cup 1.5 juice.cup 16/3 zest.cup 16 ; ; parts=juice/zest
Limes : lime juice, lime zest, lime wedge, lime peel, lime rind, key lime, key lime juice ; lb 6 slice .12 wedge 1/6 strip .2 cup 2 juice.cup 8 zest.cup 24 ; ; parts=juice/zest
Oranges : orange zest, orange peel, orange rind, navel orange, valencia orange, fresh orange juice ; lb 2 slice .12 wedge 1/6 strip .12 cup 1 juice.cup 3 zest.cup 10 ; ; parts=juice/zest
Blood oranges : blood orange juice ; lb 3 cup 1.3 juice.cup 4 zest.cup 12 ; ; parts=juice/zest
Clementines or tangerines : clementine, tangerine, mandarin orange, mandarin, tangerine juice ; lb 5 cup 2 juice.cup 5 zest.cup 16 ; ; parts=juice/zest
Grapefruits : pink grapefruit, grapefruit juice, grapefruit zest ; lb 1 cup .7 juice.cup 1.4 zest.cup 6 ; ; parts=juice/zest
Apples : baking apple, gala apple, fuji apple, honeycrisp apple, golden delicious apple, mcintosh apple, cooking apple, red apple ; cup .8 lb 2.5 slice .08
Granny Smith apples : granny smith, green apple, tart apple ; cup .8 lb 2.5 slice .08
Pears : bosc pear, anjou pear, bartlett pear ; cup .9 lb 2.4
Bananas : ; cup 2.5 lb 3
Peaches : ; cup 1.4 lb 3
Nectarines : ; cup 1.4 lb 3
Plums : ; cup 2.3 lb 5
Apricots : fresh apricot ; cup 5 lb 10
Mangoes : mango ; cup 1 lb 1.4
Papaya : ; cup .5 lb .7
Kiwis : kiwi fruit, kiwifruit ; cup 2.5 lb 5
Pineapple, fresh : pineapple, fresh pineapple ; cup .22 lb .28 slice .1
Watermelon : seedless watermelon ; cup .06 lb .07
Cantaloupe or honeydew : cantaloupe, melon, honeydew, honeydew melon ; cup .18 lb .25
Pomegranates : pomegranate seed, pomegranate aril ; cup 1.2
Fresh figs : fig ; cup 5 lb 11

@ Produce | oz
Baby carrots : ; cup 4.5 ea .35 ; 16 bag
Tomatillos : ; ea 2 cup 5
Tomatoes : beefsteak tomato, heirloom tomato, vine ripened tomato, ripe tomato, campari tomato ; ea 6 cup 6.5 slice .8
Plum tomatoes : roma tomato, italian plum tomato ; ea 3 cup 6.5
Cherry or grape tomatoes : cherry tomato, grape tomato, baby tomato, cocktail tomato, sungold tomato, mini tomato ; ea .55 cup 5.25 ; 10.5 pint (about 10 oz)
Potatoes : baking potato, all purpose potato, boiling potato, waxy potato, white potato ; ea 7 cup 5.3
Russet potatoes : russet, idaho potato, russet baking potato ; ea 9 cup 5.3
Yukon Gold potatoes : yukon gold, yukon potato, yellow potato, gold potato ; ea 6 cup 5.3
Red potatoes : red skinned potato, red bliss potato, red skin potato ; ea 5 cup 5.3
Baby potatoes : new potato, fingerling potato, fingerling, small potato, creamer potato, baby yukon gold potato, small red potato, baby red potato, small yukon gold potato, small new potato, small waxy potato ; ea 1.5 cup 5.3 ; 24 bag
Sweet potatoes : yam ; ea 9 cup 4.7
Pearl onions : cipollini onion, cipollini, boiling onion ; ea .5 cup 5 ; 10 bag
Broccoli : broccoli floret, broccoli crown ; cup 4 head 12 ea 12 bunch 20 stalk 6
Broccolini : baby broccoli ; cup 3 bunch 8 ; 8 bunch
Broccoli rabe : broccoli raab, rapini ; bunch 16 cup 2 ; 16 bunch (about 1 lb)
Brussels sprouts : brussel sprout ; cup 3.2 ea .7
Green beans : string bean, wax bean ; cup 4 ea .25 handful 3
Haricots verts : haricot vert, french green bean ; cup 4 ; 8 bag, 12 bag
Sugar snap peas : snap pea, sugar snap ; cup 3 ; 8 bag
Snow peas : ; cup 3 ; 6 bag
Mushrooms, cremini or white : mushroom, cremini, cremini mushroom, crimini mushroom, crimini, button mushroom, white mushroom, baby bella mushroom, baby bella, white button mushroom, brown mushroom, baby portobello mushroom ; cup 2.7 ea .65 ; 8 package, 16 package
Shiitake mushrooms : shiitake ; cup 2 ea .5 ; 3.5 package, 5 package
Mixed or wild mushrooms : wild mushroom, mixed mushroom, oyster mushroom, maitake, maitake mushroom, chanterelle, chanterelle mushroom, mixed wild mushroom, enoki mushroom, beech mushroom, exotic mushroom ; cup 2.3 ea .5 ; 4 package, 8 package
Spinach : fresh spinach, spinach leaf, baby spinach, baby spinach leaf ; cup 1 bunch 10 handful 1 leaf .05 ; 5 bag, 10 bag
Arugula : baby arugula, rocket ; cup .75 bunch 4 handful .75 ; 5 bag or clamshell
Salad greens : mixed green, salad green, mesclun, spring mix, baby green, mixed salad green, mixed baby green, baby lettuce, field green, green salad, baby kale, tender lettuce, lettuce mix ; cup .8 handful .8 head 6 ; 5 bag or clamshell
Bean sprouts : mung bean sprout ; cup 3.7 handful 1.5 ; 8 bag, 12 bag
Okra : ; cup 3.5 ea .4
Tofu, firm : tofu, firm tofu, extra firm tofu ; cup 8.5 block 14 package 14 ; 14 block
Tofu, silken : silken tofu, soft tofu ; cup 8.5 block 14 package 14 ; 14 block
Strawberries : ; cup 5 ea .6 ; 16 container
Blueberries : ; cup 5.2 ; 6 half-pint (6 oz), 11 pint (11 oz)
Raspberries : ; cup 4.4 ea .15 ; 6 container
Blackberries : ; cup 5 ea .25 ; 6 container
Mixed berries : berry, mixed berry, fresh berry ; cup 5 ; 6 container
Cranberries, fresh : cranberry, fresh cranberry ; cup 3.7 ; 12 bag
Grapes : red grape, green grape, seedless grape, red seedless grape ; cup 5.4 ea .2
Cherries : sweet cherry, sour cherry, fresh cherry, bing cherry ; cup 5 ea .3
Rhubarb : ; cup 4 stalk 3

@ Produce | head
Garlic : garlic clove, clove garlic, clove of garlic, head garlic, garlic head, bulb garlic, head of garlic ; clove .1 ea .1 tbsp .3 oz .5 bulb 1 ; ; show=clove
Cauliflower : cauliflower floret, cauliflower head ; oz 1/32 cup .18 ; 1 head (about 2 lb)
Green cabbage : cabbage, white cabbage, savoy cabbage, savoy, cabbage leaf ; oz 1/32 cup .1 leaf .05
Red cabbage : purple cabbage ; oz 1/32 cup .1 leaf .05
Napa cabbage : chinese cabbage, napa ; oz 1/32 cup .1 leaf .05
Romaine lettuce : romaine, romaine heart, romaine lettuce heart, romaine leaf, romaine lettuce leaf ; oz 1/16 cup .13 leaf .07
Iceberg lettuce : iceberg ; oz 1/20 cup .13 leaf .06 wedge .25
Butter lettuce : boston lettuce, bibb lettuce, bibb, butterhead lettuce, little gem lettuce, gem lettuce ; oz 1/6 cup .2 leaf .08
Leaf lettuce : lettuce, red leaf lettuce, green leaf lettuce, lettuce leaf ; oz 1/12 cup .13 leaf .08
Radicchio : ; oz .1 cup .25 leaf .08
Escarole : ; oz 1/16 cup .1 leaf .05
Frisée : curly endive ; oz 1/8 cup .2
Bok choy : pak choi ; oz 1/20 cup .13
Baby bok choy : ; oz 1/5 cup .5

@ Produce | bunch
Celery : celery stalk, celery rib, celery stick, celery heart, celery leaf ; stalk 1/9 ea 1/9 stick 1/9 head 1 cup .22 oz 1/16 ; ; show=stalk
Scallions : green onion, spring onion, scallion green, scallion white ; ea 1/7 cup 1 oz .25 stalk 1/7 ; ; show=ea
Asparagus : asparagus spear, asparagus stalk, green asparagus ; oz 1/16 cup .28 ea 1/18 spear 1/18 stalk 1/18 ; 1 bunch (about 1 lb) ; show=oz
Radishes : red radish ; ea .1 cup 1 oz 1/8 ; ; show=ea
Kale : lacinato kale, tuscan kale, curly kale, kale leaf, dinosaur kale ; oz .1 cup .15 leaf .1
Swiss chard : chard, rainbow chard ; oz .08 cup .15 leaf .12
Collard or mustard greens : collard, collard green, mustard green, turnip green ; oz .08 cup .15 leaf .1
Watercress : ; cup .4 oz .2 handful .2

@ Produce | inch
Fresh ginger : ginger, ginger root, gingerroot, fresh ginger root, knob ginger, ginger juice ; inch 1 piece 1 ea 2 tbsp 1 oz 1 slice .15 ; ; buy=inch
Fresh turmeric : turmeric root ; inch 1 piece 1 ea 2 tbsp 1 ; ; buy=inch

@ Produce | stalk
Lemongrass : lemongrass stalk, lemon grass, lemon grass stalk ; stalk 1 ea 1 tbsp .5 ; 1 stalk
Mixed fresh herbs : herb, fresh herb, mixed herb, mixed fresh herb, tender herb, soft herb, herb sprig ; cup 1.2 sprig 1/12 bunch 1 ea 1 ; 1 small pack (¾ oz)

@ Meat & poultry | oz
Chicken breasts : chicken breast half, boneless chicken breast, skinless chicken breast, chicken cutlet, chicken tender, chicken breast cutlet, chicken tenderloin ; ea 8 cup 5.5 ; ; bone=12
Chicken thighs : boneless chicken thigh, skinless chicken thigh ; ea 4.5 cup 5.5 ; ; bone=6
Chicken drumsticks or legs : drumstick, chicken drumstick, chicken leg, whole chicken leg, chicken leg quarter ; ea 6
Chicken wings : wing, chicken wingette, wingette ; ea 3.2
Chicken parts : chicken piece, bone in chicken ; ea 6
Chicken livers : ; ea 1.5 cup 8
Turkey breast : boneless turkey breast, turkey breast half ; ea 80
Deli turkey : sliced turkey, smoked turkey, cooked turkey ; ea 1 slice 1 cup 5
Duck breasts : ; ea 8
Duck legs : duck confit, confit duck leg ; ea 8
Ground beef : hamburger, hamburger meat, ground chuck, ground sirloin, ground round, lean ground beef, minced beef, beef mince, ground beef chuck, ground meat, burger meat ; cup 8
Ground pork : pork mince, minced pork ; cup 8
Ground turkey : turkey mince, lean ground turkey ; cup 8
Ground chicken : chicken mince ; cup 8
Ground lamb : lamb mince ; cup 8
Ground veal : ; cup 8
Beef stew meat : stew meat, stewing beef, stew beef
Beef chuck roast : chuck roast, beef chuck, chuck, boneless beef chuck, pot roast, beef pot roast, beef shoulder, beef
Beef brisket : brisket
Beef short ribs : short rib, boneless short rib, bone in short rib, boneless beef short rib ; ea 12
Flank steak : flank ; ea 24
Skirt steak : ; ea 16
Hanger steak : ; ea 16
Flat iron steak : ; ea 8
Ribeye steaks : ribeye, rib eye, rib eye steak, rib steak, tomahawk steak ; ea 14
Strip steaks : new york strip, new york strip steak, ny strip steak, shell steak, sirloin strip steak ; ea 12
Sirloin steak : sirloin, top sirloin, sirloin tip, top sirloin steak ; ea 10
Beef tenderloin : filet mignon, beef fillet, tenderloin steak, filet mignon steak, tenderloin, fillet mignon ; ea 7
Porterhouse or T-bone steak : t bone steak, porterhouse, porterhouse steak ; ea 24
Steak : beef steak, round steak, cube steak, tri tip ; ea 10
Rib roast : prime rib, standing rib roast, beef rib roast
Beef shanks : ; ea 16
Oxtails :
Round roast : eye round, eye of round, eye round roast, top round, bottom round, beef round
Veal cutlets : veal scallopini, veal scaloppine, veal ; ea 4
Veal shanks : osso buco ; ea 14
Veal chops : ; ea 10
Pork shoulder : pork butt, boston butt, pork shoulder roast, pork shoulder butt, boneless pork shoulder, boneless pork butt, pork
Pork loin : pork loin roast, pork roast, boneless pork loin
Crown roast of pork : pork crown roast ;
Pork tenderloin : ; ea 16
Pork chops : pork cutlet, pork loin chop, rib chop ; ea 8 ; ; bone=10
Pork ribs : sparerib, spare rib, pork rib, baby back rib, baby back, pork sparerib, country style rib, st louis rib ; rack 40
Pork belly : belly pork
Salt pork : fatback ; cup 5 ; 12 package
Ham hocks : smoked ham hock, ham bone, smoked ham bone ; ea 12
Ham : cooked ham, smoked ham, black forest ham, deli ham, baked ham, sliced ham, country ham, ham steak ; slice 1 ea 1 cup 5 strip .5
Bacon : smoked bacon, slab bacon, applewood smoked bacon, bacon strip, bacon slice, lardon, streaky bacon, thick cut bacon ; slice 1 strip 1 ea 1 cup 8 piece 1 ; 12 package, 16 package
Pancetta : guanciale ; slice .5 cup 5 ; 4 package, 8 package
Prosciutto : serrano ham, parma ham, speck ; slice .5 ea .5 cup 4 ; 3 package, 6 package
Canadian bacon : ; slice 1 ea 1 ; 6 package
Italian sausage : sausage, bulk sausage, pork sausage, sausage meat, fresh sausage, breakfast sausage, bulk italian sausage, sausage link, sweet sausage, hot sausage ; ea 4 link 4 cup 8
Chicken sausage : turkey sausage ; ea 3 link 3
Andouille sausage : andouille ; link 3.4 ea 3.4 ; 13.5 package
Kielbasa : smoked sausage, polish sausage ; link 14 ea 14 ; 14 package
Mexican chorizo, fresh : mexican chorizo, fresh chorizo ; link 3 ea 3 ; 12 package
Spanish chorizo, cured : chorizo, spanish chorizo, chorizo sausage, dried chorizo, cured chorizo ; link 3.5 ea 3.5 cup 5 ; 7 package
Bratwurst : brat ; ea 4 link 4
Salami : soppressata, genoa salami, hard salami ; slice .3 cup 4 ; 4 package, 8 package
Pepperoni : ; slice .07 cup 4 ; 6 package
Mortadella : ; slice .7
Lamb shoulder : boneless lamb shoulder, lamb stew meat, lamb
Leg of lamb : lamb leg, boneless leg of lamb
Lamb chops : lamb loin chop, lamb rib chop ; ea 4
Rack of lamb : lamb rack ; ea 24 rack 24
Lamb shanks : ; ea 16

@ Meat & poultry | ea
Whole chicken : chicken, roasting chicken, fryer chicken, broiler chicken, chicken fryer ; lb .27
Rotisserie or cooked chicken : rotisserie chicken, cooked chicken, shredded chicken, shredded cooked chicken, cooked shredded chicken, leftover chicken, cooked chicken breast, poached chicken, chicken meat ; cup .28 oz .055
Whole turkey : turkey ; lb 1/14
Duck : whole duck, duckling ; lb .2
Cornish hens : cornish game hen, game hen, rock cornish hen ; lb .75
Hot dogs : frankfurter, frank, wiener, cocktail frank ; oz .5 ; 8 package (8 count)

@ Seafood | oz
Salmon : salmon fillet, salmon steak, skin on salmon, center cut salmon ; ea 6 fillet 6 piece 6
Cod or other white fish : cod, cod fillet, haddock, black cod, scrod, pollock, hake, hake fillet, white fish fillet, white fish, firm white fish, flaky white fish, fish fillet, fish ; ea 6 fillet 6 piece 6
Halibut : halibut fillet ; ea 6 fillet 6 piece 6
Tuna steaks : ahi tuna, fresh tuna, ahi ; ea 6 piece 6
Swordfish : swordfish steak ; ea 7
Sole or flounder : sole, flounder, sole fillet, flounder fillet ; ea 4 fillet 4
Tilapia or catfish : tilapia, catfish, tilapia fillet, catfish fillet ; ea 5 fillet 5
Snapper : red snapper, snapper fillet, red snapper fillet ; ea 6 fillet 6
Sea bass : branzino, black bass, striped bass, bass, grouper, mahi mahi, mahi ; ea 6 fillet 6
Trout : trout fillet ; ea 8 fillet 5
Monkfish : ; ea 6 fillet 6
Shrimp : prawn, jumbo shrimp, large shrimp, raw shrimp, cooked shrimp ; ea .6 cup 5.5
Sea scallops : scallop, diver scallop ; ea 1.3 cup 8
Bay scallops : ; ea .15 cup 8
Mussels : ; ea .7 cup 5
Clams : littleneck clam, littleneck, cherrystone clam, manila clam ; ea 1.4
Lobster : live lobster ; ea 24
Lobster meat : cooked lobster meat, lobster tail, cooked lobster ; ea 5 cup 5
Crab, in the shell : crab, dungeness crab, crab leg, soft shell crab, crab claw ; ea 24
Crabmeat : crab meat, lump crab, lump crabmeat, lump crab meat, jumbo lump crab, jumbo lump crabmeat ; cup 5 ; 8 container, 16 container
Squid : calamari, octopus ; cup 8
Smoked salmon : lox, gravlax ; slice 1 cup 5 ; 4 package, 8 package
Smoked trout : smoked trout fillet, smoked whitefish ; fillet 4 ea 4 cup 5

@ Seafood | ea
Oysters : shucked oyster ; cup 16

@ Dairy & eggs | floz
Milk : whole milk, 2% milk, skim milk, low fat milk, lowfat milk, 1% milk, nonfat milk, reduced fat milk ; ; 8 half-pint, 16 pint, 32 quart, 64 half gallon, 128 gallon
Heavy cream : cream, whipping cream, heavy whipping cream, double cream, thickened cream, thick cream ; ; 8 half-pint, 16 pint, 32 quart
Light cream : table cream, single cream ; ; 8 half-pint, 16 pint
Half-and-half : half & half ; ; 8 half-pint, 16 pint, 32 quart
Whipped cream : whipped topping, cool whip ; cup 2 ; 8 can or tub (7 to 8 oz)
Buttermilk : low fat buttermilk ; ; 16 pint, 32 quart, 64 half gallon
Sour cream : full fat sour cream, low fat sour cream ; container 8 ; 8 tub (8 oz), 16 tub (16 oz), 24 tub (24 oz)
Crème fraîche : ; ; 8 tub (8 oz)
Greek yogurt, plain : greek yogurt, plain greek yogurt, greek style yogurt, full fat greek yogurt, plain full fat greek yogurt, labneh, labne ; ; 5.2 single cup (5.3 oz) x1, 16 tub (16 oz), 32 tub (32 oz)
Yogurt, plain : yogurt, plain yogurt, whole milk yogurt, plain whole milk yogurt, low fat yogurt ; ; 5.5 single cup (5 to 6 oz) x1, 32 tub (32 oz)
Almond, oat or soy milk : almond milk, oat milk, soy milk, non dairy milk, unsweetened almond milk ; ; 32 quart, 64 half gallon
Eggnog : ; ; 32 quart

@ Dairy & eggs | oz
Butter : unsalted butter, salted butter, sweet butter, cold butter, melted butter, stick butter, stick unsalted butter, butter stick, european butter, cultured butter ; cup 8 stick 4 ea .5 slice .5 package 16 ; 8 box (½ lb, 2 sticks), 16 box (1 lb, 4 sticks)
Margarine : ; cup 8 stick 4 ; 16 box (1 lb, 4 sticks)
Ghee : clarified butter ; cup 7.6 ; 7.5 jar, 13 jar
Fresh ravioli or tortellini : ravioli, tortellini, cheese tortellini, cheese ravioli ; cup 4 ; 9 package, 20 package
Crescent rolls or biscuit dough : crescent roll, crescent roll dough, biscuit dough, refrigerated biscuit, refrigerated crescent roll, refrigerated crescent dinner roll, crescent dough, canned biscuit ; can 8 package 8 tube 8 ; 8 tube, 16 tube

@ Dairy & eggs | ea
Eggs : large egg, whole egg, egg yolk, egg white, yolk, hard boiled egg, hard cooked egg, egg wash, beaten egg, poached egg, fried egg ; cup 5 white.cup 8 yolk.cup 14 ; 6 half-dozen, 12 dozen, 18 18-pack ; parts=yolk/white

@ Dairy & eggs | oz | cheese
Parmesan : parmigiano reggiano, parmigiano, parmesan reggiano, grana padano, parm, parmesean, parmesan rind ; cup 3.5 piece 2 ; 5 wedge or tub, 8 wedge or tub
Pecorino Romano : pecorino, romano ; cup 3.5 ; 5 wedge or tub, 8 wedge or tub
Cheddar : sharp cheddar, white cheddar, extra sharp cheddar, yellow cheddar, mild cheddar, sharp white cheddar, medium cheddar ; cup 4 slice .8 ; 8 block or bag, 16 block or bag
Mozzarella : low moisture mozzarella, part skim mozzarella, shredded mozzarella, whole milk mozzarella ; cup 4 slice .8 ; 8 block or bag, 16 block or bag
Fresh mozzarella : buffalo mozzarella, bocconcini, mozzarella ball, mini mozzarella ball, mozzarella pearl, fresh mozzarella ball ; cup 5 ball 8 slice .8 ; 8 ball or tub, 16 ball or tub
Burrata : burrata ball ; cup 8 ball 4 ea 4 ; 8 tub
Gruyère : comte, emmental, emmenthaler ; cup 4 slice .8 ; 6 wedge, 8 wedge
Swiss cheese : swiss, jarlsberg ; cup 4 slice .8 ; 8 package
Fontina : taleggio ; cup 4 slice .8 ; 8 wedge
Provolone : provolone piccante ; cup 4 slice .8 ; 8 package
Monterey Jack : jack, pepper jack, colby jack, colby, mexican blend, mexican cheese blend, mexican ; cup 4 slice .8 ; 8 block or bag, 16 block or bag
Gouda : smoked gouda, havarti, muenster ; cup 4 slice .8 ; 7 wedge
Manchego : ; cup 4 ; 6 wedge
Asiago : ; cup 3.5 ; 5 wedge or tub
American cheese : american, velveeta ; cup 4 slice .7 ; 8 package, 16 package
Feta : crumbled feta, greek feta ; cup 5 ; 4 tub, 8 block
Goat cheese : chevre, fresh goat, soft goat, goat cheese log, goat, montrachet ; cup 4.5 log 4 ; 4 log, 8 log
Blue cheese : gorgonzola, roquefort, stilton, crumbled blue, blue, maytag blue ; cup 4.5 ; 5 wedge or tub, 8 wedge or tub
Brie : camembert ; cup 4.5 ea 8 ; 8 wheel
Ricotta : whole milk ricotta, fresh ricotta, part skim ricotta ; cup 8.7 ; 15 tub, 32 tub
Ricotta salata : ; cup 5 ; 8 wedge
Cream cheese : philadelphia cream cheese, neufchatel ; cup 8 package 8 ; 8 block
Mascarpone : ; cup 8 ; 8 tub, 16 tub
Cottage cheese : ; cup 8 ; 16 tub, 24 tub
Cotija or queso fresco : cotija, queso fresco, queso anejo ; cup 4.5 ; 10 round
Halloumi : paneer ; cup 5 ; 8 block
Boursin : ; cup 8 ; 5.2 box
Cheese, any kind : cheese, shredded cheese, grated cheese, sliced cheese ; cup 4 slice .8 ; 8 package

@ Bakery | loaf
Crusty bread : bread, country bread, rustic bread, sourdough bread, sourdough, italian bread, artisan bread, sourdough loaf, peasant bread, toast, bread cube, crusty country bread, bread slice, country loaf, french bread, day old bread, rustic loaf, crusty loaf, stale bread, bread loaf ; ea 1/14 oz 1/16 slice 1/14 piece 1/14 cup .1
White sandwich bread : white bread, sandwich bread, whole wheat bread, pullman bread, wheat bread, texas toast, multigrain bread, rye bread ; ea 1/18 oz 1/20 slice 1/18 piece 1/18 cup .06
Brioche or challah : brioche, challah, brioche bread, challah bread, brioche loaf ; ea 1 oz 1/16 slice 1/12 cup .1
Ciabatta or focaccia : ciabatta, focaccia, ciabatta bread, ciabatta loaf ; ea 1 oz 1/16 slice 1/12 cup .1

@ Bakery | ea
Baguettes : french baguette, crostini, baguette slice ; loaf 1 slice 1/24 oz .1 cup .12 inch 1/22
Cornbread : ; cup .12
Pound cake : angel food cake, sponge cake ;
Hamburger buns : bun, burger bun, brioche bun, potato bun, sesame seed bun, kaiser roll, sesame seed hamburger bun, brioche hamburger bun ; ; 8 package (8 count)
Hot dog buns : split top bun, hot dog roll, split top hot dog bun ; ; 8 package (8 count)
Slider buns or dinner rolls : slider bun, dinner roll, slider roll, hawaiian roll, soft roll, roll, bread roll, potato roll, crusty roll ; ; 12 package (12 count)
Sub or hoagie rolls : sub roll, hoagie roll, hero roll, submarine roll, sandwich roll ; ; 6 package (6 count)
Pita bread : pita, pocket pita, flatbread ; ; 6 package (6 count)
Naan : naan bread ; ; 2 package (2 count)
English muffins : ; ; 6 package (6 count)
Bagels : ; ; 6 package (6 count)
Croissants : ; ; 4 package (4 count)
Flour tortillas : tortilla, wrap ; ; 10 package (10 count)
Corn tortillas : ; ; 30 package (30 count)
Taco shells or tostadas : tostada, tostada shell, taco shell ; ; 12 box (12 count)
Ladyfingers : savoiardi ; oz 3.4 ; 24 package (7 oz)

@ Bakery | oz
Pizza dough : ; ball 16 ea 16 ; 16 ball

@ Bakery | slice
Bread for fresh crumbs : fresh bread crumb, coarse bread crumb, soft bread crumb, fresh coarse bread crumb, coarse fresh bread crumb, homemade bread crumb, fresh white bread crumb ; cup 2 oz 1 ; ; buy=slice

@ Pasta, rice & beans | oz
Spaghetti : thin spaghetti, spaghettini ; cup 4 ; 16 box
Linguine : linguini, linguine fini ; cup 4 ; 16 box
Fettuccine : fettucine, tagliatelle, pappardelle, fettuccini ; cup 4 ; 16 box
Bucatini : perciatelli ; cup 4 ; 16 box
Angel hair pasta : angel hair, capellini ; cup 4 ; 16 box
Penne : penne rigate, penne pasta, mostaccioli ; cup 3.5 ; 16 box
Rigatoni : paccheri, mezzi rigatoni ; cup 3 ; 16 box
Ziti : ; cup 3.5 ; 16 box
Fusilli or rotini : fusilli, rotini, cavatappi, gemelli, campanelle, cellentani, spiral pasta ; cup 3 ; 16 box
Farfalle : bow tie pasta, bowtie pasta, farfalle pasta ; cup 2.5 ; 16 box
Orecchiette : orecchiette pasta ; cup 3.3 ; 16 box
Pasta shells : shell pasta, shell, conchiglie, small shell, medium shell ; cup 3 ; 16 box
Elbow macaroni : macaroni, elbow, elbow pasta ; cup 4 ; 16 box
Orzo : orzo pasta ; cup 6.5 ; 16 box
Ditalini : small pasta, tubetti, pastina, ditali ; cup 4.5 ; 16 box
Pasta, any shape : pasta, short pasta, long pasta, tubular pasta, tube pasta ; cup 3.7 ; 16 box
Jumbo shells : jumbo pasta shell ; cup 3 ea .33 ; 12 box
Lasagna noodles : lasagna, no boil lasagna noodle, lasagna sheet, no boil noodle, lasagne, no cook lasagna noodle, oven ready lasagna noodle ; ea .75 sheet .75 ; 9 box (9 oz no-boil) x1, 16 box
Egg noodles : wide egg noodle, noodle ; cup 1.7 ; 12 bag, 16 bag
Ramen noodles : ramen, instant ramen, instant ramen noodle ; cup 2 package 3 ea 3 ; 3 package
Rice noodles : rice vermicelli, rice stick, vermicelli, pad thai noodle, glass noodle, cellophane noodle ; cup 2 ; 8 package, 14 package
Soba or udon noodles : soba, soba noodle, udon, udon noodle, lo mein noodle, chinese egg noodle, asian noodle, chinese noodle ; cup 3 ; 9.5 package
Gnocchi : potato gnocchi ; cup 6 ; 16 package
White rice : rice, long grain rice, long grain white rice, carolina rice, converted rice ; cup 6.5 ; 16 bag, 32 bag, 80 bag (5 lb) ; rice
Jasmine rice : ; cup 6.5 ; 32 bag, 80 bag (5 lb) ; rice
Basmati rice : basmati ; cup 6.5 ; 32 bag, 80 bag (5 lb) ; rice
Brown rice : long grain brown rice ; cup 6.5 ; 16 bag, 32 bag ; rice
Arborio rice : arborio, carnaroli rice, risotto rice, bomba rice, carnaroli ; cup 7 ; 16 bag, 32 bag ; rice
Sushi or short-grain rice : sushi rice, short grain rice, short grain white rice, medium grain rice, sticky rice, glutinous rice ; cup 7 ; 32 bag ; rice
Wild rice : wild rice blend ; cup 6 ; 8 box or bag, 16 box or bag ; rice
Couscous : ; cup 6.2 ; 10 box
Pearl couscous : israeli couscous ; cup 5.5 ; 8 box
Quinoa : ; cup 6 ; 12 bag, 16 bag
Farro : pearled farro, semi pearled farro ; cup 6.5 ; 8.5 bag, 16 bag
Pearl barley : barley, pearled barley ; cup 7 ; 16 bag
Bulgur : bulgur wheat, cracked wheat ; cup 5.5 ; 16 bag, 24 bag
Polenta or grits : polenta, grit, stone ground grit, coarse cornmeal, quick grit, instant polenta ; cup 5.7 ; 24 bag
Lentils : green lentil, brown lentil, french green lentil, black lentil, beluga lentil, puy lentil, lentils du puy, french lentil ; cup 7 ; 16 bag
Red lentils : split red lentil ; cup 7 ; 16 bag
Split peas : green split pea, yellow split pea ; cup 7 ; 16 bag
Dried black beans : ; cup 6.7 ; 16 bag
Dried chickpeas : ; cup 6.7 ; 16 bag
Dried white beans : ; cup 6.7 ; 16 bag
Dried kidney beans : ; cup 6.7 ; 16 bag
Dried pinto beans : ; cup 6.7 ; 16 bag
Dried black-eyed peas : ; cup 6.7 ; 16 bag
Dried lima or butter beans : ; cup 6.7 ; 16 bag
Rolled oats : oat, old fashioned oat, old fashioned rolled oat, oatmeal, quick oat, quick cooking oat, quick rolled oat ; cup 3.2 ; 18 canister, 42 canister
Granola : ; cup 4 ; 12 bag
Panko bread crumbs : panko, panko crumb, japanese bread crumb ; cup 2.1 ; 8 box
Bread crumbs, dry : bread crumb, dry bread crumb, italian bread crumb, plain bread crumb, dried bread crumb, seasoned bread crumb, fine dry bread crumb, fine bread crumb, plain dry bread crumb, italian seasoned bread crumb, italian style bread crumb ; cup 3.8 ; 8 canister, 15 canister
Croutons or stuffing cubes : stuffing, stuffing mix, herb stuffing, stuffing cube, crouton ; cup 1.5 ; 6 bag, 12 bag
Corn flakes : cornflake, cornflake crumb, corn flake crumb ; cup 1 ; 12 box
Rice Krispies : rice krispy, crisp rice cereal, puffed rice, rice cereal ; cup 1 ; 9 box, 12 box
Chex cereal : chex, corn chex, rice chex, wheat chex ; cup 1.1 ; 12 box
Crackers : saltine, ritz cracker, saltine cracker, oyster cracker, butter cracker, water cracker ; cup 2.5 ea .11 ; 14 box
Tortilla chips : corn chip, dorito, frito ; cup 1 ; 11 bag
Potato chips : ; cup .8 ; 8 bag
Pretzels : pretzel rod, mini pretzel ; cup 1.5 ; 16 bag
Kombu, wakame or bonito : kombu, wakame, bonito flake, dashi, dashi powder, instant dashi, hondashi ; cup .5 ea .35 piece .35 sheet .35 ; 2 bag

@ Pasta, rice & beans | ea
Rice paper wrappers : rice paper, spring roll wrapper ; sheet 1 ; 25 package (12 oz)
Nori : nori sheet, seaweed, toasted nori, nori seaweed ; sheet 1 oz 10 ; 10 package (10 sheets)

@ Canned & jarred | oz
Black beans, canned : black bean, black turtle bean ; cup 10 ; 15 can ; dried=dried_black_beans bean
Chickpeas, canned : chickpea, garbanzo bean, garbanzo, chick pea ; cup 10 ; 15 can ; dried=dried_chickpeas bean
White beans, canned : white bean, cannellini bean, cannellini, great northern bean, navy bean, white kidney bean, small white bean ; cup 10 ; 15 can ; dried=dried_white_beans bean
Kidney beans, canned : kidney bean, red kidney bean, red bean, dark red kidney bean ; cup 10 ; 15 can ; dried=dried_kidney_beans bean
Pinto beans, canned : pinto bean ; cup 10 ; 15 can ; dried=dried_pinto_beans bean
Black-eyed peas, canned : black eyed pea ; cup 10 ; 15 can ; dried=dried_black-eyed_peas bean
Butter beans, canned : butter bean, lima bean, gigante bean, large white bean ; cup 10 ; 15 can ; dried=dried_lima_or_butter_beans bean
Refried beans : ; cup 9 ; 16 can
Baked beans : pork and bean ; cup 9 ; 16 can, 28 can
Chili beans : ; cup 9 ; 16 can
Diced tomatoes, canned : diced tomato, canned diced tomato, canned tomato, petite diced tomato, chopped canned tomato, stewed tomato, canned chopped tomato ; cup 8.5 ; 14.5 can, 28 can
Fire-roasted tomatoes, canned : fire roasted tomato, fire roasted diced tomato ; cup 8.5 ; 14.5 can, 28 can
Whole peeled tomatoes, canned : whole peeled tomato, whole tomato, peeled tomato, san marzano tomato, canned whole tomato, san marzano, peeled plum tomato, whole plum tomato, canned plum tomato, italian tomato, whole peeled plum tomato, whole canned tomato, san marzano plum tomato ; cup 8.5 ea 2.5 ; 14.5 can, 28 can
Crushed tomatoes, canned : crushed tomato, canned crushed tomato, ground tomato ; cup 8.8 ; 15 can, 28 can
Tomato purée : passata, strained tomato, pureed tomato ; cup 8.8 ; 15 can, 28 can
Tomato sauce : canned tomato sauce ; cup 8.6 ; 8 can, 15 can, 29 can
Tomato paste : double concentrated tomato paste, tomato concentrate, sun dried tomato paste ; cup 9.3 tube 4.5 ; 6 can, 12 can
Tomatoes with green chiles (Rotel) : rotel, ro tel, rotel tomato, diced tomato with green chile, diced tomato and green chile, tomato with green chile, tomato and green chile ; cup 8.5 ; 10 can
Marinara or pasta sauce : marinara, marinara sauce, pasta sauce, spaghetti sauce, pizza sauce ; cup 8.8 ; 15 jar, 24 jar
Alfredo sauce : ; cup 8.5 ; 15 jar
Salsa : tomato salsa, red salsa, chunky salsa, picante sauce, pico de gallo ; cup 8.8 ; 16 jar, 24 jar
Salsa verde : green salsa, tomatillo salsa ; cup 8.8 ; 16 jar
Enchilada sauce : red enchilada sauce, green enchilada sauce ; cup 8.5 ; 10 can, 19 can, 28 can
Sweetened condensed milk : condensed milk ; cup 11 ; 14 can
Tuna, canned : tuna, canned tuna, oil packed tuna, italian tuna, albacore tuna, solid white tuna, tuna fish ; cup 5.5 ; 5 can
Clams, canned : canned clam, chopped clam, minced clam, canned baby clam, baby clam ; cup 7 ; 6.5 can, 10 can
Sardines : ; cup 5 ; 4 can
Kalamata or black olives : kalamata olive, kalamata, black olive, nicoise olive, oil cured olive, oil cured black olive, gaeta olive, greek olive, calamata olive ; cup 5 ea .14 ; 6 jar, 10 jar
Green olives : castelvetrano olive, castelvetrano, cerignola olive, spanish olive, manzanilla olive, pimento stuffed olive, pimiento stuffed olive, stuffed olive, green spanish olive, picholine olive, stuffed green olive, pimento stuffed green olive ; cup 5 ea .14 ; 6 jar, 10 jar
Olives, any kind : olive, mixed olive, pitted olive, marinated olive, assorted olive ; cup 5 ea .14 ; 6 jar, 10 jar
Olive tapenade : tapenade ; cup 8 ; 8 jar
Capers : nonpareil caper, salt packed caper, brined caper, small caper, caperberry ; cup 4.8 ea .02 ; 2 jar, 3.5 jar, 8 jar
Artichoke hearts, canned : artichoke heart, canned artichoke heart, quartered artichoke heart, canned artichoke ; cup 6 ea 1.2 ; 14 can
Marinated artichoke hearts : marinated artichoke ; cup 6 ; 6.5 jar, 12 jar
Roasted red peppers, jarred : roasted red pepper, roasted red bell pepper, jarred roasted red pepper, roasted pepper, piquillo pepper, jarred roasted pepper ; cup 6.5 ea 4 ; 12 jar, 16 jar
Pimientos : pimento, diced pimento, sliced pimiento, diced pimiento ; cup 7 ; 4 jar
Sun-dried tomatoes : oil packed sun dried tomato ; cup 4.5 ea .15 ; 8.5 jar
Chipotles in adobo : chipotle, chipotle chile, chipotle pepper, chipotle chile in adobo, chipotle pepper in adobo, canned chipotle, adobo sauce, chipotle in adobo sauce, chipotle chile in adobo sauce, canned chipotle chile, adobo ; cup 8.5 ea .5 ; 7 can
Green chiles, canned : green chile, diced green chile, canned green chile, chopped green chile, canned diced green chile, mild green chile, canned chopped green chile, hatch chile, hatch green chile ; cup 8 ; 4 can, 7 can
Pickled jalapeños : pickled jalapeno slice, jarred jalapeno, sliced pickled jalapeno ; cup 5 slice .1 ; 12 jar
Pepperoncini or pickled peppers : pepperoncini, banana pepper, peperoncini, pickled pepper, cherry pepper, pickled cherry pepper, peppadew, hot cherry pepper, peppadew pepper ; cup 5 ea .4 ; 12 jar, 16 jar
Calabrian chiles : calabrian chile paste, crushed calabrian chile ; cup 8 ea .2 ; 7 jar, 10 jar
Dill pickles : pickle, pickle slice, dill pickle slice, dill pickle chip, pickle chip, sour pickle, pickle juice, pickle spear, pickle brine, bread and butter pickle, kosher dill pickle, dill pickle spear ; cup 5.5 ea 2.5 slice .25 spear .8 ; 16 jar, 24 jar
Cornichons : gherkin ; cup 5 ea .2 ; 7 jar, 12 jar
Pickle relish : relish, sweet pickle relish, sweet relish, dill relish, dill pickle relish ; cup 8.6 ; 10 jar
Sauerkraut : ; cup 8.5 ; 16 jar or bag, 32 jar or bag
Kimchi : ; cup 8.5 ; 14 jar
Giardiniera : ; cup 5 ; 16 jar
Corn, canned : canned corn, creamed corn, cream style corn ; cup 9 ; 8.5 can, 15 can
Water chestnuts : ; cup 5 ; 8 can
Hearts of palm : heart of palm ; cup 5 ; 14 can
Hominy : ; cup 8.5 ; 15 can, 25 can
Bamboo shoots : ; cup 5 ; 8 can
Pumpkin purée : pumpkin, canned pumpkin, solid pack pumpkin ; cup 8.6 ; 15 can, 29 can
Cranberry sauce : whole berry cranberry sauce, jellied cranberry sauce ; cup 9.5 ; 14 can
Applesauce : apple sauce ; cup 8.6 ; 23 jar
Pineapple, canned : crushed pineapple, canned pineapple, pineapple chunk, pineapple ring, pineapple tidbit ; cup 8.7 ; 8 can, 20 can
Pie filling : cherry pie filling, apple pie filling ; cup 9 ; 21 can
Maraschino cherries : luxardo cherry, cocktail cherry ; cup 6 ea .18 ; 10 jar
Condensed cream soup : cream of mushroom soup, cream of chicken soup, condensed soup, cream of celery soup, condensed cream of mushroom soup, condensed cream of chicken soup, tomato soup ; cup 9 ; 10.5 can
Grape leaves : ; ea .15 leaf .15 ; 16 jar
Peanut butter : creamy peanut butter, smooth peanut butter, natural peanut butter, crunchy peanut butter, chunky peanut butter ; cup 9.3 ; 16 jar
Almond butter : cashew butter ; cup 9 ; 12 jar
Nutella : chocolate hazelnut spread ; cup 10.4 ; 13 jar
Apricot jam : apricot preserve ; cup 11.3 ; 10 jar, 18 jar
Raspberry jam : raspberry preserve, seedless raspberry jam ; cup 11.3 ; 10 jar, 18 jar
Strawberry jam : strawberry preserve ; cup 11.3 ; 10 jar, 18 jar
Orange marmalade : marmalade ; cup 11.3 ; 10 jar, 18 jar
Fig jam : fig preserve, fig spread ; cup 11.3 ; 10 jar
Red currant or other jelly : red currant jelly, currant jelly, grape jelly, jelly, apple jelly, red pepper jelly, pepper jelly ; cup 11.3 ; 10 jar, 18 jar
Jam, any flavor : jam, preserve, fruit preserve, cherry preserve, cherry jam, blackberry jam, blueberry jam, peach preserve, peach jam ; cup 11.3 ; 10 jar, 18 jar
Tahini : tahini paste, sesame paste ; cup 8.5 ; 11 jar, 16 jar
Pesto : basil pesto ; cup 8.5 ; 6.5 jar or tub
Hummus : ; cup 8.7 ; 10 tub
Guacamole : ; cup 8 ; 8 tub

@ Canned & jarred | floz
Chicken broth : chicken stock, broth, stock, turkey stock, turkey broth, chicken bone broth, bone broth ; can 14.5 container 32 box 32 package 32 ; 14.5 can, 32 carton
Beef broth : beef stock, beef consomme, veal stock, beef bone broth, consomme, demi glace, brown stock ; can 14.5 container 32 box 32 package 32 ; 14.5 can, 32 carton
Vegetable broth : vegetable stock, mushroom broth, mushroom stock, veggie broth, veggie stock ; can 14.5 container 32 box 32 package 32 ; 14.5 can, 32 carton
Seafood stock : fish stock, fish broth, shrimp stock, lobster stock ; container 32 ; 32 carton
Clam juice : bottled clam juice, clam broth ; ; 8 bottle
Coconut milk : unsweetened coconut milk, full fat coconut milk, light coconut milk, canned coconut milk ; ; 13.5 can
Coconut cream : cream of coconut ; can 13.5 ; 5.4 can, 13.5 can
Evaporated milk : ; can 12 ; 5 can, 12 can

@ Canned & jarred | ea
Anchovies : anchovy fillet, oil packed anchovy, oil packed anchovy fillet, flat anchovy, flat anchovy fillet ; fillet 1 oz 5.5 tsp 1 can 11 jar 11 slice 1 ; 11 tin (2 oz)

@ Canned & jarred | tsp
Anchovy paste : ; oz 5.5 ; 8.8 tube (1.6 oz)
Bouillon : bouillon cube, chicken bouillon, beef bouillon, better than bouillon, chicken bouillon cube, bouillon powder, chicken bouillon powder, chicken base, chicken bouillon granule, beef bouillon cube, vegetable bouillon, chicken stock powder, stock cube, chicken stock cube, beef base, chicken powder, vegetable bouillon cube, beef stock cube, chicken stock concentrate, beef bouillon powder ; ea 1 cube 1 oz 6 ; 8 small box, 44 jar (8 oz)

@ Oils, vinegars & condiments | floz
Olive oil : extra virgin olive oil, evoo, light olive oil, virgin olive oil, extra virgin oil, ev olive oil ; ; 8.5 bottle, 17 bottle, 25.5 bottle, 34 bottle, 51 bottle ; pantry
Neutral oil (canola or vegetable) : oil, neutral oil, vegetable oil, canola oil, canola, cooking oil, safflower oil, sunflower oil, corn oil, veg oil, salad oil, frying oil, neutral cooking oil, soybean oil, safflower ; ; 16 bottle, 24 bottle, 48 bottle, 128 jug ; pantry
Grapeseed oil : grapeseed, grape seed oil ; ; 17 bottle ; pantry
Avocado oil : ; ; 8.5 bottle, 17 bottle ; pantry
Peanut oil : ; ; 24 bottle, 64 jug ; pantry
Sesame oil, toasted : sesame oil, toasted sesame oil, asian sesame oil, dark sesame oil ; ; 5 bottle, 11 bottle ; pantry
Chili oil : hot chile oil ; ; 6 bottle
Walnut or hazelnut oil : walnut oil, hazelnut oil, pistachio oil ; ; 8.5 bottle
Truffle oil : white truffle oil, black truffle oil ; ; 3.4 bottle
Red wine vinegar : ; ; 12.7 bottle, 17 bottle
White wine vinegar : ; ; 12.7 bottle, 17 bottle
Champagne vinegar : ; ; 12.7 bottle
Sherry vinegar : sherry wine vinegar ; ; 12.7 bottle
Rice vinegar : unseasoned rice vinegar, rice wine vinegar, seasoned rice vinegar, seasoned rice wine vinegar ; ; 12 bottle
Cider vinegar : apple cider vinegar ; ; 16 bottle, 32 bottle
Balsamic vinegar : balsamic, white balsamic vinegar, aged balsamic vinegar, white balsamic ; ; 8.5 bottle, 17 bottle
Balsamic glaze : balsamic reduction ; ; 8.5 bottle
White vinegar : distilled white vinegar, distilled vinegar ; ; 16 bottle, 32 bottle
Malt vinegar : ; ; 12 bottle
Black vinegar : chinese black vinegar, chinkiang vinegar ; ; 17 bottle
Vinegar, any kind : vinegar ; ; 16 bottle
Soy sauce : low sodium soy sauce, light soy sauce, reduced sodium soy sauce, soy, less sodium soy sauce ; ; 5 bottle, 10 bottle, 15 bottle
Dark soy sauce : ; ; 17 bottle
Tamari : ; ; 10 bottle
Fish sauce : asian fish sauce, nam pla ; ; 7 bottle, 24 bottle
Worcestershire sauce : worcestershire, worchestershire sauce, worcester sauce ; ; 5 bottle, 10 bottle, 15 bottle
Mirin : rice wine ; ; 10 bottle, 17 bottle
Shaoxing wine : shaoxing, chinese rice wine, chinese cooking wine, shaohsing wine, shao hsing rice wine, shaoxing rice wine, shaoxing cooking wine ; ; 25 bottle
Hot sauce : tabasco, franks red hot, hot pepper sauce, tabasco sauce, louisiana hot sauce, cholula, red hot sauce, franks hot sauce, crystal hot sauce ; ; 5 bottle, 12 bottle
Liquid smoke : ; ; 3.5 bottle
Ponzu : ponzu sauce ; ; 12 bottle
Maple syrup : pure maple syrup, syrup ; ; 8 bottle, 12.5 bottle, 32 bottle
Pomegranate molasses : ; ; 10 bottle
Agave syrup : agave, agave nectar ; ; 11.75 bottle

@ Oils, vinegars & condiments | oz
Coconut oil : virgin coconut oil, refined coconut oil ; cup 7.7 ; 14 jar
Duck fat : goose fat, schmaltz, chicken fat, rendered duck fat, beef tallow ; cup 7.2 ; 7 jar, 11 jar
Sriracha : sriracha sauce ; cup 9 ; 9 bottle, 17 bottle
Oyster sauce : ; cup 10 ; 9 bottle, 18 bottle
Hoisin sauce : hoisin ; cup 9.5 ; 8.5 jar
Plum sauce : ; cup 9.5 ; 7 jar
Dijon mustard : dijon, smooth dijon mustard ; cup 8.8 ; 8 jar, 12 jar
Whole-grain mustard : grainy mustard, grainy dijon mustard, coarse grain mustard, grain mustard, coarse mustard, whole grain dijon mustard, stone ground mustard, grain dijon mustard, country mustard, coarse grained mustard, wholegrain mustard ; cup 8.8 ; 8 jar
Yellow or brown mustard : mustard, yellow mustard, brown mustard, spicy brown mustard, prepared mustard, honey mustard, american mustard ; cup 8.8 ; 8 bottle, 14 bottle
Mayonnaise : hellmanns mayonnaise, kewpie mayonnaise, mayonaise ; cup 7.8 ; 15 jar, 30 jar
Ketchup : catsup ; cup 9.6 ; 14 bottle, 20 bottle, 32 bottle
Barbecue sauce : ; cup 10 ; 18 bottle
Honey : clover honey, hot honey, raw honey ; cup 12 ; 8 bottle, 12 bottle, 24 bottle
Molasses : unsulphured molasses, dark molasses, unsulfured molasses, mild molasses ; cup 11.8 ; 12 jar
Prepared horseradish : horseradish, horseradish sauce, white horseradish, cream style horseradish, grated horseradish, fresh horseradish ; cup 8 ; 8 jar
Gochujang : korean chile paste ; cup 10 ; 7.5 tub or bottle, 17.5 tub or bottle
Miso : white miso, miso paste, white miso paste, red miso, yellow miso, shiro miso, red miso paste ; cup 9.7 ; 8 tub, 16 tub
Harissa : harissa paste ; cup 8.5 ; 5 jar or tube, 10 jar or tube
Curry paste : red curry paste, thai red curry paste, green curry paste, thai curry paste, thai green curry paste ; cup 9 ; 4 jar
Chili garlic sauce or sambal : chile garlic sauce, sambal oelek, sambal, chile paste, asian chile paste, chile garlic paste, chile sauce, hot chile sauce, garlic chile sauce ; cup 9 ; 8 jar, 18 jar
Chili crisp : spicy chile crisp ; cup 8 ; 7.5 jar
Sweet chili sauce : thai sweet chile sauce ; cup 9.5 ; 10 bottle
Chili bean paste (doubanjiang) : doubanjiang, chile bean paste, broad bean paste, black bean sauce, black bean paste, fermented black bean, chile bean sauce, black bean garlic sauce ; cup 9 ; 8 jar
Tamarind paste : tamarind, tamarind concentrate ; cup 9 ; 8 jar
Bottled salad dressing : ranch, ranch dressing, blue cheese dressing, caesar dressing, italian dressing, salad dressing, vinaigrette ; cup 8 ; 16 bottle
Mango chutney : chutney, major grey chutney ; cup 10 ; 9 jar
Steak or teriyaki sauce : steak sauce, a1 sauce, teriyaki sauce, teriyaki ; cup 9 ; 10 bottle
Tartar or cocktail sauce : tartar sauce, cocktail sauce, remoulade ; cup 8 ; 8 jar

@ Oils, vinegars & condiments | ea
Cooking spray : nonstick cooking spray, vegetable oil spray, nonstick spray, vegetable cooking spray, pam, olive oil spray, oil spray, baking spray, nonstick vegetable oil spray, cooking oil spray, non stick cooking spray, olive oil cooking spray, canola oil spray, non stick spray ; ; 99 can (5 to 6 oz) ; pantry

@ Baking | oz
All-purpose flour : flour, ap flour, unbleached all purpose flour, unbleached flour, plain flour, white flour, wondra flour, wondra, a p flour, instant flour ; cup 4.3 ; 32 bag (2 lb), 80 bag (5 lb) ; pantry
Bread flour : 00 flour, high gluten flour, strong flour ; cup 4.3 ; 80 bag (5 lb)
Cake flour : pastry flour ; cup 4 ; 32 box (2 lb)
Self-rising flour or baking mix : self rising flour, self raising flour, bisquick, pancake mix, baking mix ; cup 4.3 ; 40 box or bag (about 2½ lb), 80 bag (5 lb)
Whole-wheat flour : rye flour, spelt flour, whole wheat pastry flour, white whole wheat flour, buckwheat flour ; cup 4.2 ; 80 bag (5 lb)
Semolina flour : semolina ; cup 5.8 ; 24 bag
Almond flour : almond meal, ground almond ; cup 3.5 ; 16 bag
Gluten-free flour : rice flour, white rice flour, sweet rice flour, chickpea flour, glutinous rice flour, coconut flour, brown rice flour, potato flour, gluten free all purpose flour ; cup 5 ; 22 bag
Cornmeal : yellow cornmeal, corn meal, fine cornmeal, medium grind cornmeal, white cornmeal, masa harina, masa, fine yellow cornmeal ; cup 5 ; 24 bag
Granulated sugar : sugar, white sugar, cane sugar, superfine sugar, caster sugar, granulated white sugar, raw sugar, turbinado sugar, demerara sugar, sanding sugar, sugar cube, coarse sugar, fine sugar, sparkling sugar, pearl sugar ; cup 7 cube .14 ea .14 ; 32 bag (2 lb), 64 bag (4 lb) ; pantry
Light brown sugar : brown sugar, golden brown sugar, palm sugar, coconut sugar ; cup 7.5 ; 32 bag (2 lb) ; pantry
Dark brown sugar : muscovado sugar, dark muscovado sugar ; cup 7.5 ; 32 bag (2 lb) ; pantry
Powdered sugar : confectioners sugar, icing sugar, 10x sugar ; cup 4.2 ; 16 box or bag (1 lb), 32 bag (2 lb) ; pantry
Cornstarch : corn starch, cornflour, tapioca starch, arrowroot, potato starch, arrowroot powder, tapioca flour ; cup 4.5 ; 16 box ; pantry
Baking powder : double acting baking powder ; cup 7 ; 8 can ; pantry
Baking soda : bicarbonate of soda, bicarb soda ; cup 8 ; 8 box, 16 box ; pantry
Unsweetened cocoa powder : cocoa, cocoa powder, unsweetened cocoa, dutch process cocoa, dutch process cocoa powder, natural cocoa powder, dutch cocoa ; cup 3 ; 8 can
Chocolate chips : semisweet chocolate chip, semi sweet chocolate chip, bittersweet chocolate chip, dark chocolate chip, chocolate morsel, semisweet morsel, semi sweet morsel, mini chocolate chip, milk chocolate chip, semi sweet chocolate morsel, semisweet chocolate morsel, chocolate chunk ; cup 6 ; 12 bag
White chocolate : white chocolate chip, white chip ; cup 6 ; 11 bag
Bittersweet or dark chocolate : bittersweet chocolate, dark chocolate, chocolate, 70% chocolate, chocolate bar, shaved chocolate, dark bittersweet chocolate, baking chocolate, chocolate shaving, bitter sweet chocolate ; cup 6 square 1 ea 1 ; 4 bar
Semisweet chocolate : semi sweet chocolate, semisweet baking chocolate ; cup 6 square 1 ea 1 ; 4 bar
Unsweetened chocolate : unsweetened baking chocolate ; cup 6 square 1 ea 1 ; 4 bar
Milk chocolate : ; cup 6 square 1 ; 4 bar
Peanut butter, butterscotch or toffee chips : peanut butter chip, butterscotch chip, toffee bit, heath bar, toffee chip, butterscotch morsel, cinnamon chip ; cup 6 ; 10 bag
Shredded coconut : coconut, sweetened shredded coconut, coconut flake, unsweetened coconut, flaked coconut, sweetened coconut, unsweetened shredded coconut, sweetened flaked coconut, sweetened coconut flake, unsweetened coconut flake, desiccated coconut ; cup 3 ; 7 bag, 14 bag
Graham crackers : graham cracker sheet, graham, digestive biscuit ; cup 3 ea .55 sheet .55 ; 14.4 box
Graham cracker crumbs : graham crumb ; cup 3.8 ; 13.5 box
Marshmallows : mini marshmallow, large marshmallow, miniature marshmallow ; cup 1.7 ea .25 ; 10 bag
Marshmallow Fluff : marshmallow creme, fluff ; cup 5 ; 7.5 jar
Vegetable shortening : shortening, crisco, lard ; cup 6.8 ; 16 can
Cake or brownie mix : cake mix, yellow cake mix, brownie mix, devils food cake mix, chocolate cake mix, white cake mix ; ea 15 box 15 package 15 ; 15 box
Instant pudding mix : pudding mix, instant pudding, instant vanilla pudding, vanilla pudding mix, vanilla instant pudding, instant vanilla pudding mix, chocolate pudding mix ; cup 6 box 3.4 package 3.4 ; 3.4 box, 5.1 box
Jell-O : gelatin dessert ; box 3 package 3 ; 3 box, 6 box
Sprinkles : rainbow sprinkle, nonpareil ; cup 6.5 ; 3 jar
Pectin : sure jell ; cup 5 ; 1.75 box
Chocolate wafer cookies : chocolate wafer, oreo, oreo cookie, chocolate sandwich cookie, chocolate cookie, chocolate graham cracker ; cup 4 ea .4 ; 14 package
Gingersnaps or other cookies : gingersnap, cookie, vanilla wafer, shortbread cookie, gingersnap cookie, amaretti, amaretti cookie, nilla wafer, biscoff cookie, shortbread, speculoos cookie ; cup 4 ea .25 ; 11 package
Powdered milk : milk powder, dry milk, dry milk powder, nonfat dry milk, nonfat dry milk powder, buttermilk powder, malted milk powder, powdered buttermilk, malt powder ; cup 4.3 ; 9.6 box
Caramels : soft caramel, caramel candy, caramel bit ; cup 6 ea .3 ; 11 bag
Caramel or chocolate sauce : caramel sauce, dulce de leche, hot fudge, chocolate sauce, fudge sauce, chocolate syrup ; cup 10.5 ; 12 jar
Espresso powder : instant espresso, instant espresso powder, instant coffee, instant coffee granule, instant coffee powder, espresso granule ; cup 2.4 ; 2 jar
Meringue powder : egg white powder ; cup 4 ; 4 jar

@ Baking | floz
Corn syrup : light corn syrup, dark corn syrup, golden syrup ; ; 16 bottle
Vanilla extract : vanilla, pure vanilla extract, vanilla paste, vanilla bean paste, pure vanilla, vanilla essence ; ; 1 bottle, 2 bottle, 4 bottle ; pantry
Almond extract : ; ; 1 bottle, 2 bottle ; pantry
Peppermint, lemon or other extract : peppermint extract, mint extract, lemon extract, orange extract, maple extract, rum extract, coconut extract ; ; 1 bottle ; pantry
Rose or orange blossom water : rose water, orange blossom water, orange flower water, rosewater ; ; 3 bottle

@ Baking | packet
Yeast : active dry yeast, instant yeast, dry yeast, rapid rise yeast, dried yeast, instant dry yeast, fast rising yeast, yeast packet, quick rise yeast, rapid rise instant yeast ; package 1 envelope 1 ea 1 tsp 1/2.25 oz 4 ; 3 strip of 3 packets (¼ oz each), 18 jar (4 oz)
Unflavored gelatin : gelatin, powdered gelatin, gelatine, unflavored gelatin powder ; package 1 envelope 1 ea 1 tsp .4 oz 4 ; 4 box of 4 envelopes (1 oz)

@ Baking | ea
Vanilla beans : vanilla pod

@ Baking | tsp
Food coloring : food color, gel food coloring, food colouring ; ; 24 box ; pantry

@ Nuts & dried fruit | oz
Walnuts : walnut half, walnut piece ; cup 4 ea .1 ; 6 bag, 10 bag, 16 bag
Pecans : pecan half, pecan piece ; cup 3.8 ea .05 ; 6 bag, 10 bag, 16 bag
Almonds : whole almond, raw almond, roasted almond, marcona almond, blanched almond, smoked almond ; cup 5 ea .04 ; 6 bag, 10 bag, 16 bag
Sliced or slivered almonds : sliced almond, slivered almond, toasted sliced almond, toasted slivered almond, flaked almond, almond slice, almond sliver, blanched slivered almond ; cup 3.6 ; 6 bag, 10 bag
Pine nuts : pignoli, pignoli nut ; cup 4.8 ; 2 bag, 4 bag, 8 bag
Pistachios : shelled pistachio, pistachio nut, roasted pistachio ; cup 4.4 ; 6 bag, 12 bag
Hazelnuts : filbert ; cup 4.8 ; 8 bag
Cashews : cashew nut, roasted cashew ; cup 4.8 ; 8 bag or can, 16 bag or can
Peanuts : roasted peanut, salted peanut, dry roasted peanut ; cup 5.2 ; 6 jar or bag, 16 jar or bag
Mixed or other nuts : nut, mixed nut, macadamia nut, macadamia, chestnut, brazil nut, candied pecan, candied walnut, candied nut ; cup 4.5 ; 6 bag, 10 bag
Pumpkin seeds : pepita, toasted pumpkin seed ; cup 4.6 ; 8 bag
Sunflower seeds : ; cup 5 ; 8 bag
Chia, flax or hemp seeds : chia seed, flaxseed, flax seed, hemp seed, flaxseed meal, chia, flax ; cup 5.6 ; 12 bag
Raisins or currants : raisin, golden raisin, sultana, currant, dried currant ; cup 5.3 ; 12 box or bag
Dried cranberries : craisin ; cup 4 ; 5 bag, 12 bag
Dates : medjool date, dried date, medjool ; cup 5.5 ea .7 ; 8 package, 12 package
Dried apricots : ; cup 4.8 ea .28 ; 6 bag
Dried cherries or blueberries : dried cherry, dried tart cherry, dried sour cherry, dried blueberry ; cup 5 ; 5 bag
Dried figs : dried mission fig, mission fig, dried black mission fig ; cup 5.3 ea .4 ; 8 bag
Prunes : dried plum ; cup 6 ea .33 ; 9 bag
Candied ginger : crystallized ginger, crystallised ginger ; cup 5.5 ; 4 bag
Mixed dried or candied fruit : dried fruit, mixed dried fruit, candied fruit, dried mango, candied orange peel, candied citron, candied peel, candied orange ; cup 5 ; 8 bag
Dried mushrooms : dried porcini, porcini, dried porcini mushroom, dried mushroom, porcini mushroom, dried shiitake mushroom, dried wild mushroom, dried shiitake, dried morel ; cup 1 ea .1 ; .5 package, 1 package

@ Spices | tsp
Kosher salt : coarse salt, coarse kosher salt, diamond crystal kosher salt, morton kosher salt, diamond crystal salt, diamond kosher salt ; oz 5 ; 270 box (3 lb) ; pantry
Salt : table salt, fine salt, sea salt, fine sea salt, fine kosher salt, iodized salt, coarse sea salt, pickling salt, canning salt, celtic sea salt, himalayan salt, pink salt ; oz 5 ; 130 canister (26 oz) ; pantry
Flaky sea salt : flaky salt, maldon, maldon salt, maldon sea salt, fleur de sel, finishing salt, flake sea salt, flaked sea salt, sel gris ; oz 8 ; 60 box (8.5 oz) ; pantry
Saffron : saffron thread, saffron strand ; ea .02 ; 2 small jar (0.02 oz)
Taco or fajita seasoning : taco seasoning, fajita seasoning, taco seasoning mix, taco seasoning packet ; package 7 envelope 7 oz 7 ; 7 packet (1 oz)
Ranch seasoning mix : ranch seasoning, ranch dressing mix, dry ranch dressing mix, ranch dressing seasoning, dry ranch, ranch mix, ranch seasoning packet ; package 9 envelope 9 oz 9 ; 9 packet (1 oz)
Onion soup or gravy mix : onion soup mix, dry onion soup mix, french onion soup mix, lipton onion soup mix, au jus mix, gravy mix, au jus gravy mix, brown gravy mix, onion soup ; package 12 envelope 12 oz 12 ; 12 packet (1 oz)

@ Spices | ea
Dried chiles : ancho chile, guajillo chile, dried ancho chile, dried guajillo chile, dried red chile, chile de arbol, guajillo, ancho, arbol chile, dried chile de arbol, pasilla chile, dried arbol chile, new mexico chile, guajillo pepper, ancho pepper, dried red chile pepper, small dried red chile, whole dried red chile ; oz 5 cup 8 ; 8 bag (2 to 3 oz)

@ Spices | oz
Nutritional yeast : ; cup 2 ; 4.5 bag

@ Spices | jar | pantry
Black pepper : pepper, ground pepper, ground black pepper, cracked black pepper, cracked pepper, black peppercorn, peppercorn, whole black peppercorn, coarse black pepper, pink peppercorn, green peppercorn, cracked peppercorn, coarse ground black pepper ; net 1.5 ea .02
White pepper : ground white pepper, white peppercorn, white pepper powder ; net 1.5
Sichuan peppercorns : szechuan peppercorn, ground sichuan pepper, sichuan pepper, sichuan pepper powder ; net 1
Red pepper flakes : crushed red pepper, crushed red pepper flake, chile flake, red chile flake, hot red pepper flake, dried red pepper flake, dried chile flake, aleppo pepper, aleppo, pepper flake, crushed red chile flake, gochugaru, korean chile flake, korean red pepper flake, hot pepper flake, red hot pepper flake, crushed chile flake, crushed hot red pepper, dried crushed red pepper, crushed red chile pepper, crushed hot red pepper flake, marash pepper, urfa pepper, urfa biber, aleppo style pepper, crushed red chile ; net 1.5
Cayenne : cayenne pepper, ground cayenne, ground red pepper, cayenne powder, ground cayenne pepper, red chile powder, hot chile powder ; net 1.75
Paprika : sweet paprika, hungarian paprika, hot paprika, sweet hungarian paprika, hungarian sweet paprika ; net 2.1
Smoked paprika : pimenton, spanish paprika, sweet smoked paprika, smoked spanish paprika, hot smoked paprika, smoked sweet paprika, pimenton de la vera ; net 1.75
Chili powder : mexican chile powder, dark chile powder, kashmiri chile powder ; net 2.5
Ancho or chipotle chile powder : ancho chile powder, chipotle powder, chipotle chile powder, ground chipotle, ancho powder, ground chipotle chile, new mexico chile powder, ground ancho chile ; net 1.75
Ground cumin : cumin, cumin powder ; net 1.5
Cumin seeds : whole cumin, whole cumin seed ; net 1.5
Ground coriander : coriander, coriander powder ; net 1.25
Coriander seeds : whole coriander, whole coriander seed ; net 1
Turmeric : ground turmeric, turmeric powder ; net 1.5
Ground ginger : ginger powder, powdered ginger, dried ginger, dry ginger ; net 1
Ground cinnamon : cinnamon, cinnamon sugar ; net 2.4
Cinnamon sticks : stick cinnamon, whole cinnamon ; net .75 ea 2.6 stick 2.6 piece 2.6
Nutmeg : ground nutmeg, grated nutmeg, whole nutmeg, freshly grated nutmeg, fresh nutmeg, mace ; net 1.1 ea 2
Ground cloves : clove powder ; net 1.2
Whole cloves : clove ; net .75 ea .1 clove .1
Allspice : ground allspice, allspice berry, whole allspice ; net 1.2 ea .1
Cardamom : ground cardamom, cardamom pod, green cardamom pod, cardamom seed, green cardamom, black cardamom pod ; net 1 ea .15
Star anise : star anise pod, whole star anise ; net .6 ea 1.5 piece 1.5
Fennel seeds : ground fennel, fennel pollen, ground fennel seed ; net 1
Mustard seeds : yellow mustard seed, brown mustard seed, black mustard seed ; net 1.5
Dry mustard : mustard powder, ground mustard, dry mustard powder, colemans mustard, english mustard, dried mustard, mustard flour, colemans dry mustard ; net 1.75
Caraway seeds : caraway ; net 1
Celery seeds or celery salt : celery seed, celery salt ; net 1.5
Poppy seeds : ; net 1.4
Anise seeds : aniseed, anise ; net 1
Dill seeds : ; net 1
Fenugreek : fenugreek leaf, fenugreek seed, kasuri methi, dried fenugreek leaf ; net 1
Juniper berries : juniper ; net .8 ea .15
Sesame seeds : toasted sesame seed, white sesame seed, black sesame seed, toasted white sesame seed, sesame ; net 2
Everything bagel seasoning : everything seasoning ; net 2.3
Garlic powder : granulated garlic, dried garlic, garlic granule, granulated garlic powder, dried minced garlic ; net 3
Garlic salt : ; net 5
Onion powder : granulated onion, granulated onion powder, dried onion, dried minced onion, dried onion flake, onion salt, minced dried onion ; net 2.6
Bay leaves : bay, dried bay leaf, fresh bay leaf, turkish bay leaf ; net .12 ea .7 leaf .7
Italian seasoning : dried italian seasoning, italian herb, dried italian herb, mixed dried herb, dried herb, dried mixed herb, italian herb seasoning, italian seasoning blend ; net .75
Mexican oregano : dried mexican oregano ; net .6
Herbes de Provence : herbes de provence, herbs de provence ; net .65
Poultry seasoning : ; net .65
Old Bay seasoning : old bay, seafood seasoning ; net 2.6
Curry powder : curry, madras curry powder, mild curry powder, yellow curry powder ; net 1.75
Garam masala : ; net 1.7
Five-spice powder : chinese five spice, five spice, chinese five spice powder, 5 spice powder ; net 1.75
Za’atar : ; net 1.5
Sumac : ground sumac ; net 1.7
Pumpkin pie spice : apple pie spice, pumpkin spice ; net 1.7
Cajun or Creole seasoning : cajun seasoning, creole seasoning, blackening seasoning, cajun spice, blackened seasoning ; net 2.5
Lemon pepper : lemon pepper seasoning ; net 3
Seasoned salt : lawrys seasoned salt, seasoning salt, adobo seasoning, steak seasoning, montreal steak seasoning, lawrys ; net 4
MSG : monosodium glutamate, accent, ajinomoto, accent seasoning ; net 4
Cream of tartar : ; net 1.5

@ Frozen | oz
Frozen peas : pea, green pea, baby pea, petite pea, english pea, petit pois, fresh pea, frozen green pea, shelled pea, frozen baby pea, sweet pea, frozen petite pea ; cup 5 ; 10 bag, 16 bag
Frozen corn : frozen corn kernel, frozen sweet corn ; cup 5.5 ; 10 bag, 16 bag
Frozen spinach : frozen chopped spinach, frozen leaf spinach, chopped frozen spinach ; cup 6 package 10 box 10 ; 10 box, 16 bag
Frozen edamame or fava beans : edamame, shelled edamame, frozen edamame, fava bean ; cup 5.5 ; 10 bag, 16 bag
Frozen mixed vegetables : frozen vegetable, mixed vegetable, frozen pea and carrot, pea and carrot, stir fry vegetable ; cup 5 ; 12 bag, 16 bag
Frozen artichoke hearts : frozen artichoke ; cup 5 ; 9 bag, 12 bag
Frozen berries or fruit : frozen berry, frozen blueberry, frozen raspberry, frozen strawberry, frozen mixed berry, frozen cherry, frozen fruit, frozen mango ; cup 5 ; 10 bag, 16 bag
Frozen hash browns or fries : hash brown, frozen hash brown, tater tot, frozen hash brown potato, frozen french fry, french fry ; cup 4 ; 30 bag
Frozen pearl onions : frozen small white onion ; cup 5 ; 14 bag
Puff pastry : frozen puff pastry, puff pastry sheet, sheet puff pastry, frozen puff pastry sheet, all butter puff pastry, dufour puff pastry ; sheet 8.65 ea 8.65 package 17.3 box 17.3 ; 17.3 box (17.3 oz, 2 sheets)
Phyllo dough : phyllo, filo, phyllo sheet, filo pastry, filo dough, phyllo pastry, frozen phyllo dough ; sheet .8 ea .8 package 16 box 16 ; 16 box

@ Frozen | ea
Pie crust : pie shell, pie dough, frozen pie crust, refrigerated pie crust, pastry dough, deep dish pie crust, pie pastry, pastry crust, unbaked pie crust, tart shell, pastry shell ; package 2 box 2 ; 2 box (2 crusts)
Wonton wrappers : wonton, dumpling wrapper, gyoza wrapper, egg roll wrapper, wonton skin, potsticker wrapper ; sheet 1 ; 48 package (12 oz)

@ Frozen | floz
Ice cream or sorbet : ice cream, vanilla ice cream, coffee ice cream, chocolate ice cream, sorbet, gelato, lemon sorbet ; ; 16 pint, 48 tub (1½ quarts)

@ Wine, beer & spirits | floz
Dry white wine : white wine, sauvignon blanc, chardonnay, pinot grigio, wine, dry white, riesling, dry riesling, crisp white wine, sauvignon blanc wine ; bottle 25.4 ; 6.4 mini bottle (187 ml) x1, 25.4 bottle (750 ml)
Dry red wine : red wine, cabernet sauvignon, pinot noir, merlot, burgundy, cabernet, zinfandel, chianti, full bodied red wine, syrah, burgundy wine ; bottle 25.4 ; 6.4 mini bottle (187 ml) x1, 25.4 bottle (750 ml)
Sparkling wine : champagne, prosecco, cava ; bottle 25.4 ; 6.4 mini bottle (187 ml) x1, 25.4 bottle (750 ml)
Marsala or Madeira : marsala, marsala wine, dry marsala, sweet marsala, dry marsala wine, sweet marsala wine, madeira, madeira wine ; bottle 25.4 ; 12.7 half bottle (375 ml) x1, 25.4 bottle (750 ml)
Dry sherry : sherry, sherry wine, cooking sherry, cream sherry, fino sherry ; bottle 25.4 ; 12.7 half bottle (375 ml) x1, 25.4 bottle (750 ml)
Port : ruby port, port wine, tawny port ; bottle 25.4 ; 12.7 half bottle (375 ml) x1, 25.4 bottle (750 ml)
Dry vermouth : vermouth, white vermouth, dry white vermouth, lillet ; bottle 25.4 ; 12.7 half bottle (375 ml) x1, 25.4 bottle (750 ml)
Sweet vermouth : red vermouth ; bottle 25.4 ; 12.7 half bottle (375 ml) x1, 25.4 bottle (750 ml)
Sake : ; bottle 25.4 ; 10 small bottle (300 ml) x1, 25.4 bottle (750 ml)
Brandy or Cognac : brandy, cognac, calvados, applejack, apple brandy, armagnac, kirsch, grappa ; bottle 25.4 ; @liquor
Bourbon or whiskey : bourbon, whiskey, whisky, rye whiskey, scotch, rye, bourbon whiskey, irish whiskey ; bottle 25.4 ; @liquor
Rum : dark rum, light rum, white rum, spiced rum, gold rum ; bottle 25.4 ; @liquor
Vodka : ; bottle 25.4 ; @liquor
Gin : london dry gin ; bottle 25.4 ; @liquor
Tequila : blanco tequila, silver tequila, mezcal, tequila blanco, reposado tequila ; bottle 25.4 ; @liquor
Orange liqueur : grand marnier, cointreau, triple sec, orange curacao ; bottle 25.4 ; @liquor
Coffee liqueur : kahlua, irish cream, baileys ; bottle 25.4 ; @liquor
Amaretto or other liqueur : amaretto, frangelico, limoncello, chambord, liqueur, anisette, sambuca, elderflower liqueur, st germain, peach schnapps, maraschino liqueur ; bottle 25.4 ; @liquor
Pernod or anise liqueur : pernod, pastis, ouzo, absinthe ; bottle 25.4 ; @liquor
Campari or Aperol : campari, aperol ; bottle 25.4 ; @liquor
Beer : lager, stout, ale, guinness, pale ale, light beer, dark beer, lager beer, pilsner, wheat beer, mexican beer, amber ale, brown ale, mexican lager ; bottle 12 can 12 ; 12 can or bottle
Hard cider : dry cider ; bottle 12 can 12 ; 12 can or bottle

@ Wine, beer & spirits | tsp
Bitters : angostura bitter, orange bitter, angostura ; ; 24 bottle (4 fl oz)

@ Drinks | floz
Orange juice : oj ; ; 12 bottle, 52 carton
Apple cider or juice : apple cider, apple juice, cider, sweet cider ; ; 10 bottle, 64 bottle
Pineapple juice : ; ; 6 can x2, 46 can
Cranberry or other juice : cranberry juice, cranberry juice cocktail, pomegranate juice, grape juice, cherry juice, tart cherry juice ; ; 10 bottle, 64 bottle
Tomato or V8 juice : tomato juice, v8, v8 juice, clamato, vegetable juice ; ; 5.5 can x2, 46 bottle
Bloody Mary mix : ; ; 32 bottle
Club soda, seltzer or tonic : club soda, seltzer, sparkling water, soda water, tonic, tonic water, mineral water, seltzer water ; ; 12 can x2, 33.8 bottle (1 liter)
Soda : cola, coke, coca cola, ginger ale, ginger beer, root beer, sprite, 7up, dr pepper, lemon lime soda ; can 12 ; 12 can x3, 67.6 bottle (2 liter)
Coconut water : ; ; 11 carton
Coffee : brewed coffee, strong coffee, espresso, strong brewed coffee, hot coffee, black coffee, brewed espresso, ground coffee, hot brewed coffee, strong black coffee
Tea : tea bag, black tea, green tea, earl grey tea
Lemonade : frozen lemonade concentrate, limeade

@ Other | ea | pantry
Skewers : wooden skewer, bamboo skewer, metal skewer, toothpick ; ; 999 package ()
Parchment paper : parchment, wax paper ; ; 999 roll ()
Kitchen twine : butcher twine, kitchen string, twine, cooking twine ; ; 999 roll ()
Aluminum foil : foil, heavy duty aluminum foil ; ; 999 roll ()
Cupcake liners : muffin liner, paper liner ; ; 999 package ()

@ Other | cup | pantry
Ice : ice cube, crushed ice, cracked ice

@ Other | cup | skip
Water : warm water, cold water, hot water, boiling water, ice water, lukewarm water, tap water, pasta water, pasta cooking water, cooking water, cool water, tepid water, reserved pasta water, starchy pasta water, pasta cooking liquid, cooking liquid, room temperature water, reserved cooking liquid, poaching liquid, pan dripping, dripping, pan juice, reserved marinade, bacon fat, bacon grease, bacon dripping, water for boiling
`;

  // Fresh herbs: sold by the bunch, or in ¾-ounce packs. Last number is the ounces in a small jar of the dried herb.
  // "woody" herbs written as "1 teaspoon thyme" almost always mean dried.
  const HERBS = [
    ['Parsley', 'bunch', { cup: .6, sprig: 1 / 25, stalk: 1 / 25, ea: 1 / 25, leaf: 1 / 100, oz: .5 }, .25, '', ['flat leaf parsley', 'italian parsley', 'curly parsley', 'flat parsley', 'flat leaf parsley leaf', 'flat leaf italian parsley', 'italian parsley leaf', 'italian flat leaf parsley']],
    ['Cilantro', 'bunch', { cup: .6, sprig: 1 / 25, stalk: 1 / 25, ea: 1 / 25, leaf: 1 / 100, oz: .4 }, 0, '', ['fresh coriander', 'coriander leaf', 'cilantro tender stem']],
    ['Mint', 'bunch', { cup: .7, sprig: 1 / 12, ea: 1 / 60, leaf: 1 / 60, oz: .5 }, 0, ''],
    ['Dill', 'bunch', { cup: .7, sprig: 1 / 15, ea: 1 / 15, oz: .5 }, .5, 'woody', ['dill frond', 'dill weed']],
    ['Basil', 'small pack', { cup: 1, bunch: 2.5, sprig: 1 / 6, ea: 1 / 24, leaf: 1 / 24, oz: 1.33 }, .62, 'woody'],
    ['Thyme', 'small pack', { cup: 3.2, sprig: 1 / 20, ea: 1 / 20, oz: 1.33 }, .37, 'woody', ['lemon thyme']],
    ['Rosemary', 'small pack', { cup: 3.2, sprig: 1 / 6, ea: 1 / 6, stalk: 1 / 6, oz: 1.33 }, .62, 'woody', ['rosemary needle']],
    ['Sage', 'small pack', { cup: 1.5, sprig: 1 / 8, ea: 1 / 30, leaf: 1 / 30, oz: 1.33 }, .5, 'woody'],
    ['Oregano', 'small pack', { cup: 2, sprig: 1 / 12, ea: 1 / 12, oz: 1.33 }, .75, 'woody'],
    ['Tarragon', 'small pack', { cup: 2, sprig: 1 / 12, ea: 1 / 12, oz: 1.33 }, .2, 'woody'],
    ['Marjoram', 'small pack', { cup: 2, sprig: 1 / 12, ea: 1 / 12, oz: 1.33 }, .2, 'woody'],
    ['Chives', 'small pack', { cup: 2, sprig: 1 / 40, ea: 1 / 40, stalk: 1 / 40, oz: 1.33 }, 0, ''],
    ['Chervil', 'small pack', { cup: 1.5, sprig: 1 / 12, oz: 1.33 }, 0, ''],
  ];

  const data = { TABLE, HERBS, LIQUOR: '1.7 mini bottle (50 ml) x2, 6.8 small bottle (200 ml) x1, 12.7 half bottle (375 ml) x1, 25.4 bottle (750 ml)' };
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
  else root.GroceryData = data;
})(typeof self !== 'undefined' ? self : this);
