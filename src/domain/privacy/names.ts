/**
 * First names the masking looks for (mask.ts), on the phone and again in the AI Worker. Drawn from
 * Faker's name lists (MIT, https://fakerjs.dev) for the US, UK, India, Nigeria, Ghana, Australia
 * and Spanish, names two or more other lists share, and common names those lacked. All lowercase
 * and without accents. Worker and app copies must match; __tests__/worker-contract-test.ts checks.
 */
const list = (names: string): ReadonlySet<string> => new Set(names.trim().split(/\s+/));

/** Names on their own: hidden with or without a capital. */
export const NAMES = list(`
aadi aadidev aadinath aaditya aadrika aagam aagney aagneya aaliyah aalok aamod aanand
aanandaswarup aanandinii aanjaneya aaratrika aarav aaron aarya aaryan aasa aasha aashritha
aatmaj aatmaja aatreya aayushmaan aayushman abagail abani abbie abbigail abby abdiel abdul
abdullah abdulrahman abe abeiku abel abelard abelardo abena abhaidev abhaya abhinav abhirath
abhishek abhisyanta abigail abigale abigayle abimbola abisola abisoye abner abraham abramo
abril acaryatanaya achalesvara acharyanandana acharyasuta achille achintya achyut adaeze adah
adalberto adaline adam adamo adan adaugo addie addison ade adeboye adedayo adegoke adel adela
adelaide adelbert adele adelia adelina adeline adell adella adelle adheesh adhiraj adhrit
adikavi adina adinath aditeya aditi aditya adityanandan adityanandana adolf adolfo adolph
adolphe adolphus adrain adria adrian adriana adrianna adriano adriel adrien adrienne adripathi
advait advaya adwitiya adwoa afia afton afua agasti agastya agata agathe aglae agnes agnese
agneya agnieszka agnimitra agniprava agnivesh agrata agustin agustina ahalya ahilya ahmad ahmed
ahmet aida aidan aiden aileen aime aimee aisha aishani aishwarya aiyana ajeet ajit akande
akanni akash akeem akim akofa akorfa akos akosua akroor akshainie akshaj akshat akshata akshay
akshayakeerti akshita akua akula akumaa akunna akwasi akwesi alade alain alaina alaine alan
alana alanis alanna alano alayna alba albert alberta albertha alberto albin albina alcibiade
alcide alda alden aldo aldric alec aleen alejandra alejandrin alejandro alek alena alene
alessandra alessandro alessia alessio aletha alex alexander alexandra alexandre alexandrea
alexandria alexandro alexane alexanne alexie alexis alexys alexzander alfie alfonso alfonzo
alford alfred alfreda alfredo ali alia alica alice alicia alida alika alina alisa alisha alison
alissa alivia alix aliya aliyah aliza alize allan allegra allen allene allie allison ally alma
almira almire aloise alok alonzo alphonse alphonso althea alton alva alvah alvena alvera
alverta alvin alvina alvis alyce alycia alysa alysha alyson alyssa alysson amalia amanda amani
amara amaranaath amaresh amari amarnath amata amaya ambar ambrose amelia amelie ameline amely
america americo amerigo ameyatma amina aminah aminat aminu amir amira amish amit amiya amodini
amogh amos amparo amritambu amy amya ana anaadi anabel anabelle anagh anahi anais anala anamika
anand ananda anandamayi anang ananta ananya anasooya anastacio anastasia anastasie anasuya
anatol anatole anaya anderson andre andrea andreane andreanne andreas andree andres andrew andy
angela angele angelica angelina angeline angelique angelita angelo angie angus anibal anika
aniket anil anila anilaabh anilabh anish anissa anita aniya aniyah anjali anjaneya anjushree
anjushri ankal ankit ankita ann anna annabel annabell annabella annabelle annalise annamae
annamaria annamarie annapurna anne annelie annemarie annetta annette anni annie anny ansel
anshula ansley anthony antigone antoine antoinette anton antone antonella antonetta antonette
antoni antonia antonietta antonin antonina antonio antony antwan antwon anuja anunay anuraag
anurag anushka anusuya anwesha anya aoife apsara arabella arabelle araceli aracely araldo
archan archana archibald archie arda ardella arden ardith arely ari ariadna arian ariana ariane
arianna aric ariel arielle arin arindam aristide arjun arlene arlette arlie arlo armand armando
armani armin arnaldo arnav arne arnesh arno arnold arnoldo arnulfo aron artemis arthur artur
arturo arun aruna arvel arvid arvilla arvind arya aryan aryanna ashlee ashleigh ashlesh ashley
ashly ashlynn ashok ashton ashtyn ashwin aslesha assunta astrid athena atmaja atmanand
atmananda atreyee atreyi aube aubree aubrey aubry audie audra audreanne audrey augusta
augustina augustine augusto augustus aurelia aurelie aurelio aurore austen austin austyn ava
avadhesh avani avantika aveline avery avis awesi ayaan ayana ayden ayebatari ayesha ayinde ayla
aylin ayush ayushmati azubuike baaba baala baalaaditya baalagopaal bahula baidehi baijayanti
bailey bakula balaaditya balachandra baladitya balagopal balagovind balamani baldwin balgopal
bandhul banji bankim bankimchandra bankole baran barbara baris barnabe barney barrett barry
bart bartholome bartholomew bartolomeo basanti basile basilio bastian bastien batuhan baylee
beatrice beatriz beaulah becca becky bela belinda ben benedetta benedetto benedict benedikt
beniamino benito benjamin bennett bennie benoit benton berat berenice berkay berke bernadette
bernadine bernard bernardo berneice bernhard bernice bernie berniece bernita bert berta bertha
bertram bertrand beryl bessie beth bethany betsy bette bettie betty bettye beulah beverly bex
beyonce bhaanumati bhaasvan bhaaswar bhadra bhadrak bhadraksh bhadran bhagavaan bhagirathi
bhagvan bhagwanti bhagwati bhamini bhanumati bharadwaj bharat bhardwaj bhargava bhargavi
bhasvan bhaswar bhaumik bhavani bhaves bheeshma bhilangana bhima bhisham bhishma bhoj bhoopat
bhoopati bhooshan bhooshit bhramar bhudev bhudeva bhupati bhupen bhushan bhushit bhuvanesh
bhuvaneshwar bianca bianka bibiana bilal billie billy bilva bilwa birjesh bishnu bjorn blair
blanca blanche bob bobbie bobby bodhan bonnie boris boyd brad braden bradford bradley bradly
brady braeden brahmaanand brahmabrata brahmanandam brahmdev brajendra brajesh brandi brando
brandon brandt brandyn brannon branson braulio braxton brayan breana breanna breanne brenda
brendan brenden brendon brenna brennan brennon brent bret bri bria brian briana brianna brianne
brice bridget bridgette bridie brielle brigida brigitta brigitte brijesh brionna brisa britney
brittany broderick brody brooke brooklyn bruce bruna bruno bryan bryana bryant bryce brycen
bryon buchi buddhana budhil buford bukola bulah burak burdette burnice byron caden caio caitlin
caitlyn cale caleb caleigh calista callie callum calvin camden cameron camila camilla camille
camren camron camryn camylle candace candelario candice candide candido candra caoimhe cara
carey caridad carine carissa carl carla carlee carleton carley carli carlie carlo carlos
carlota carlotta carlton carmel carmela carmella carmelo carmen carola carolanne carole carolin
carolina caroline carolyn carolyne carrie carroll carson carter cary casandra casey casimer
casimir caspar casper cassandra cassandre cassidy cassie catalina caterina catharina catharine
catherine cathrine cathryn cathy cayla ceasar cecelia cecil cecile cecilia cecilio cedric
cedrick celestino celia celina celine cerys cesar cesare ceyda ceylin chaanakya chaaruchandra
chadd chadrick chaim chaitan chakor chakradhar chakravartee chakravarti chakrika chanakya
chanda chandak chandan chandani chandi chandini chandira chandni chandra chandraayan
chandrabhaga chandrabhan chandradev chandrakala chandraketu chandrakin chandramani chandramauli
chandramohan chandran chandranath chandrani chandraprabha chandraswaroopa chandravati chanel
chanelle chantal chapal chapala charak charleen charlene charles charley charli charlie
charline charlotta charlotte charuchandra charumati charuvrat charvi chasity chaten chatur
chatura chaturaanan chaturbhuj chauncey chaz chelsea chelsey chelsie cherechi cheryl chesley
chester chet chetan chetanaanand cheyanne cheyenne chiamaka chiara chidaakaash chidaatma
chidambar chidambaram chidananda chidi chimamanda chinedu chinmayanand chinmayananda chinonso
chinyere chiranjeev chiranjeeve chisom chitraksh chitrali chitramala chitrangada chizoba chloe
chris christa christelle christiana christiane christiano christie christin christina christine
christop christoph christophe christopher christy chukwu chukwudi chyna ciara cielo cierra
cillian cindy cirillo ciro citlali citlalli clair claire clara clarabelle clare clarence
clarissa clarisse clark claud claudia claudie claudine claudio clayton clemence clemens clement
clemente clementina clementine clemmie cleo cleora cleta cletus cleveland clifford clifton
clinton clio cloe clotilde cloyd clyde coby cody colby coleman colin colleen collin colman
colten colton columbus concepcion conchita conner connor conor conrad consolata constance
constantin consuelo cora coralie coraline corbin cordelia cordell cordia cordie corene corey
corine corinna corinne cornelia cornelius cornell corrine cortez cortney cory cosima cosimo
costanza coty courtney craig crawford creola cristal cristian cristiano cristina cristobal
cristopher cruz crystel cullen curtis cydney cynthia cyril cyrille cyrus daevi daevika dagmar
daija daisha daiwik dakota daksha dakshayani dalila dallin damaris damayanti dameon damian
damiano damien damilare damilola damion damodara damon dan dandak dandapaani dandre dane
dangelo dani danial daniel daniela daniele daniella danielle danika danilo danjuma dannie danny
dante danyka daphne daphnee daphney daquan darby darcy daren daria darian dariana darien darin
dario darion darius darla darleen darlene darnell daron darrel darrell darren darrick darrin
darrion darron darryl darshan darshwana darwin daryl dashawn dasia datta dave david davide
davin davion davon davonte dawson dax dayaamay dayaananda dayaanidhi dayamayee dayana dayna
dayne dayton deandre deangelo deanna debbie debora deborah debra declan dedric dedrick deeksha
deenabandhu deepak deepali deepan deepankar deependra deepesh deepika deeptanshu deeptendu
deepti deeptiman deeptimay deeptimayee deeptimoy deeptimoyee deevakar defne deion deja dejah
dejon dejuan delaney delbert delfina delia delilah delinda della delmer delores delpha delphia
delphine demarco demarcus demario demetria demetris demetrius demond dena denis denise deniz
dennis denny deon deondre deontae deonte dereck derek derick deron derrick desdemona deshaun
deshawn desiree desmond dessie destany destin destinee destiney destini destiny devadatt
devagya devajyoti devak devan devangana devani devansh devante devasree devdan deven devesh
deveshwar devi devika devin devon devonte devvrat devyn dewayne dewey dexter dhaanyalakshmi
dhanadeepa dhanalakshmi dhananjay dhanapati dhanesh dhanpati dhanu dhanvin dharani dharitri
dharmaketu dhatri dhruv dhyanesh dhyaneshwar dian diana diane dianna dianne diego digambar
digambara diksha dilan dilara dillan dillon dimitri dina dinakar dinesh dinkar dino dion dione
dionisio dipali dipankar dipendra dipesh diptendu divaakar divakar divjot divya diya dolores
domenic domenica domenick domenico domingo dominic dominick dominik dominique donald donato
donavon donna donnell donnie donny dora dorcas doreen dorian dorine doris dorotea dorothea
dorothee dorothy dorris dortha dorthy doug douglas doyle draupadi drona duane dudley dulari
dulce duncan durante durga durgeshwari durward dustin dwaipayan dwaipayana dwayne dwight dylan
earl earlene earline earnestine easton ebba ebiere ebiowei eda edd eddi eddie ede edgar edgard
edgardo edi edison edith edmond edmund edna edouard eduardo edward edwardo edwin edwina edyth
edythe eekalabya efe effie efrain efrem efren eileen einar eino ekaaksh ekadant ekaksh ekalavya
ekaling ekaparnika ekdant ekow ela eladio elaina elaine elakshi elbert elda eldon eldora eldred
eldridge eleanor eleanora eleanore eleazar electa elena eleni elenor elenora eleonora eleonore
elfrieda eli elia eliabeth elian eliana eliane elias elie eliezer elif elijah elinor elinore
elisa elisabeth elisabetta elise eliseo elisha elissa elita eliza elizabeth ella ellen elli
ellie elliot elliott ellis ellsworth elly elmer elmira elmo elmore elna elnora elody eloisa
eloise elouise eloy elroy elsa elsie elta elton elva elvera elvie elvin elvina elvira elvis
elwin elwira elwyn elyse elyssa elza emanuel emanuele emeka emelia emelie emeline emely emerson
emery emie emil emile emilia emiliano emilie emilio emily emin emma emmalee emmanuel emmanuelle
emmet emmett emmi emmie emmitt emmy emory emre ena enakshi enid enoch enola enrica enrico
enrique enzo eoghan ephraim erda eren eriberto eric erica erich erick ericka erik erika erin
erling erma ermanno erminia erna ernest ernesta ernestina ernestine ernesto ernie ervin erwin
eryn esha eshana eshita esi esma esme esmeralda esperanza essie esteban estefania estel estela
estell estella estelle estevan esther estrella ethan ethel ethelyn ethyl etienne ettie ettore
eudora eugene eugenia eugenie eugenio eula eulah eulalia eulalie eunice eusebio eva evalyn evan
evangelina evangeline evans eve evelin evelina eveline evelyn everardo everett everette evie
evin ewald ewell eyram ezekiel ezequiel ezra fabian fabiano fabien fabio fabiola fabrice fannie
fara farah fatima fatimah fatma faustine faustino fausto favian federica federico felice
felicia feliciano felicita feliks felipa felipe felix felton femi ferdinand fermin fernanda
fernando ferne fidel fiifi filiberto filip filippa filippo filomena finlay finley finn fiona
flavie flavio fleta fletcher fleur flo flore florence florencia florencio florian florie
florina florine floy floyd frances francesca francesco francine francis francisca francisco
francois francoise frank frankie franklin franz fred freda freddie freddy frederic frederick
frederico frederik frederique fredrick fredy freeda freida frida frieda friederike friedrich
fulvia funmilade funmilayo furkan furman gabby gabe gabriel gabriela gabriele gabriella
gabrielle gael gaetano gail gajaadhar gajabahu gajadhar gajbaahu ganak ganaka ganapati gandharv
gandharva ganesh gangesh gardner garett garfield garnett garrett garrick garry garud gary
gaspar gaspard gaston gatik gauraang gaurang gauranga gaurav gautam gautama gautami gavin
gayatri gaye gayle gaz gbeminiyi gbemisola gedeon geeta geetanjali gemine gemma geneva
genevieve gennaro genoveva geoff geoffrey georg george georges georgette georgia georgiana
georgianna georgina geovanni geovanny geovany gerald geraldine gerard gerardo gerda gerhard
germana gerry gerson gertruda gertrude ghanaanand ghanashyam ghanshyam gherardo gia giacinta
giacomo giada gian gianluca gianni gideon gifty gilberto gilda giles gilles gillian gina
ginevra gino giordano giorgia giorgio giovani giovanna giovanni giovanny girija girik girika
girindra giriraaj giriraj girish girja gisele gisella gisselle gita gitanjali giuditta giulia
giuliana giuliano giulio giuseppe gladyce gladys glenda glenn glenna glennie gloria gobinda
godfrey godiva golda gonzalo gopaal gopal gopee gopi gorakhanatha gorakhnath gordon goswami
gotum gouranga goutam govinda gracie graciela grady graham granville grayce grayson grazia greg
gregg gregoire gregor gregoria gregorio gregory greta gretchen greyson griffin griselda grover
guadalupe gudakesa gudakesha gudrun guglielmo guido guillaume guillemette guillermina guillermo
guiseppe gunnar gurdev gurpreet gus gustav gustave gustavo gwen gwendolyn gwyneth habiba hadi
hadley hagen hailee hailey hailie haleigh haley halie halim halle hallie hamish hammad hamsini
hamza hana hani hank hanna hannabel hannah hannes hans harald hari harinakshi harinarayan harit
harita harley harmon harold harpreet harriet harrison harry haruka haruto harvey hasan hasim
haskell hassan hassie hattie hayden haylee hayley haylie hazel hazle heather heber hector heema
heidi helen helena helene helga hellen heloise henderson hendrik henri henrie henrietta
henriette henrik henry herbert herman hermann hermenegildo hermina hermine herminia herminio
hernan hershel herta hertha herve hester hilario hilary hilbert hilda hildegard hillard hillary
hilma hilton himadri himani hipolito hiram hiranmay hiranmaya hiranya hiroshi hitesh hobart
hollie hollis holly homer homero horace horacio hortense hosea howard howell hoyt hubert hudson
hugh hugo hugues hulda humberto huong hussein hyman hyun iago iain ian ibrahim ida idell idella
idris ifeanyichukwu ifeoma ifunanya ignacio ignatius ignazio igor ihsan ike ikenna iker ikhidie
ilario ilayda ileana ilene iliana ilsa ilyas imani imelda immanuel imogen imogene imran ina
inder indira indra ines inez inga iona irem irena irene ireti irfan irina irma irvin irving
irwin isa isaac isabel isabela isabell isabella isabelle isac isacco isadora isadore isai
isaiah isaias isha ishaan ishan ishita isidora isidore isidoro isidro isioma isla ismael ismail
isobel isom issac itzel ivah ivan ivanna ivonne izaak izabella izaiah jabari jace jacey
jacinthe jacinto jack jackeline jackie jacklyn jaclyn jacob jacobo jacqueline jacquelyn jacques
jacynthe jada jade jaden jadesola jadon jadyn jaeden jagadish jagadisha jagathi jagdeep jagdish
jagmeet jahnu jai jaida jaiden jailyn jaime jaimini jairo jakayla jake jakob jaleel jalen jalon
jalyn jamaal jamal jamar jamarcus jamel james jameson jamey jamie jamil jamir jamison jammie
janae jane janek janelle janessa janet janice janick janie janina janine janis janiya janna
jannie jaquan jaquelin jaqueline jared jaren jarod jaron jarred jarrell jarret jarrett jarrod
jarvis jasen jasmin jasmina jasmine jason jasper jaspreet jaunita javier javon javonte jaya
jayce jayda jayde jayden jaydon jaylan jaylen jaylin jaylon jayme jayne jayson jazlyn jazmin
jazmyn jazmyne jeanette jeanie jeanne jeannette jeannie jed jedediah jedidiah jeff jefferey
jeffery jeffrey jeffry jen jena jenifer jenna jennie jennifer jennings jenny jennyfer jens
jensen jerad jerald jeramie jeramy jerel jeremiah jeremias jeremie jeremy jermain jermaine
jermey jerod jerome jeromy jeronimo jerrell jerrod jerrold jerry jess jesse jessica jessie
jessika jessy jessyca jesus jett jettie jevon jewell jignesh jiho jill jillian jim jimena jimin
jimmie jimmy jing jisoo jitender jitendra joachim joan joana joanie joann joanna joanne joannie
joanny joany joaquin jocelyn jocelyne jodi jodie jody joe joel joelle joesph joey johan johann
johanna johathan john johnathan johnathon johnnie johnny johnpaul jolayemi joleen jolie joline
jon jonah jonas jonatan jonathan jonathon joojo jordan jordane jordi jordon jordy jordyn jorge
jose josef josefa josefina josep joseph josephine josh joshua joshuah josiah josiane josianne
josie josue josy jourdain jovan jovani jovanny jovany joyce jozef juan juana juanita judah judd
jude judith judson judy jule jules juli julia julian juliana juliane julianne julie julien
juliet julieta juliette julina julio julita julius junius justen justin justina justine juston
justus justyn juwan jyoti jyotis jyotsana kabir kacey kaci kacie kaden kadin kadir kaela kaelyn
kaia kailash kailee kailey kailyn kaitlin kaitlyn kaja kala kaleb kaleigh kaley kalinda kallie
kalpana kalyani kamala kamalesh kameron kamille kamla kamlesh kamren kamron kamryn kanchan
kanishka kannan kannen kanti karan kareem kareena karelle karen kari kariane karianne karim
karina karine karl karla karlee karley karli karlie karlotta karna karol karolann karolina
karoline karson karthik kartik karunanidhi kasandra kasey kashyap kashyapi kasim kassandra
katarina katarzyna kate katelin katelyn katelynn katharina katherine katheryn kathleen kathlyn
kathryn kathryne kathy katie katlyn katlynn katrina katrine kattie katy kavon kavya kaya kaycee
kayden kayla kaylah kaylee kayleigh kayley kayli kaylie kaylin kayode keagan keanu keara keaton
keegan keeley keely keenan keerti keira keisha keith kelechi kellen kelley kelli kellie kelly
kelsi kelsie kelton kelvin kemal kemi ken kenan kendall kendra kendrick kenji kenna kennedi
kennedy kenneth kennith kenny kenton kenyatta kenyon keon kerem kerim kerry keshaun keshawn
keven kevin kevon keyon keyshawn khadija khalid khalil khanh kian kiana kianna kiara kiarra
kiel kiera kieran kiley kilian kim kimberley kimberly kira kirk kirsten kirstin kirti klara
klemens kobe koby kody kofi kojo kolby kole konrad konstantin koray korbin korey kory kraig
krishnadas krishnadasa krista kristen kristi kristian kristie kristin kristina kristine
kristofer kristoffer kristopher kristy kritika krystal krystel krystina krystyna kubra kubura
kujoe kumar kumuda kunal kurt kurtis kwabena kwadwo kwaku kwame kwamena kwasi kweku kwesi kyla
kyle kylee kyleigh kyler kylie kyra lachlan ladarius lafayette laila laisha lakshman lakshmi
lakshmidhar lakshminath lalita lamar lamont lana landen laney lara larissa laron larry larue
latif latisha latoya laura laure laureen laurel lauren laurence laurene laurens laurent
lauretta lauriane laurianne laurie laurine laury lauryn lavada lavanya lavern laverna laverne
lavina lavinia lavon lavonne lawrence lawrencia lawson laxman laxmi layan layla layne lazare
lazaro leah leandra leandro leann leanna leanne leatha leda leela leif leigh leila leilani lela
lelah leland lelia lempi lemuel lena lenna lennard lennie lenny lenora lenore leo leola leon
leona leonard leonardo leonel leonhard leonid leonidas leonie leonor leonora leopold leopoldo
leora lera leroy lesley leslie lesly lessie lester leta letha leticia letitia letizia levent
levi lewis lexi lexie lexus leyla lia liam lian liana libbie libby lida lidia lila lili lilia
lilian liliana liliane lilith lilla lilli lillian lilliana lillie lilly lily lilyan lina linda
lindsay lindsey linh linnea linnie linus linwood lionel lisa lisandro lisette litzy liv livia
liz liza lizbeth lizeth lizzie llewellyn lloyd lodovico logan lois lokesh lola lolade lolita
lonie lonnie lonny lonzo lora loraine loreen loren lorena lorene lorenz lorenza lorenzo loretta
lori lorine lorna lorraine lothaire lotta lottie louie louis louisa louise lourdes louvenia
lowell loyce luana luc luca lucas lucia lucian luciana luciano lucie lucien lucienne lucile
lucille lucinda lucio lucious lucius lucy ludie ludovico ludwig luella luigi luis luisa luise
luiza lukas luke lula lulu luna lupe lura lurline luther lyda lydia lydie lyla lyle lyn lynda
lynette lynn lynne lynsey lysanne mabel mabelle mable macey maci macie mackenzie macy madaline
madalyn maddalena maddie maddison maddy madeline madelyn madelynn madhuri madie madilyn madisen
madisyn madlen madyson maegan maeve mafalda magali magda magdalena maggie mahdi mahendra mahesh
maheswar mahmoud mahmud maia maica maida maisie maiya maja makayla makenna makenzie makinwa
malachi malati malcolm malena malia malik malika malina malinda mallie mallory malti malvina
mandaakin mandakini mandy mangalya manik manikya manish manisha manjusha manley manoj manon
manuel manuela marcel marcela marcelina marcelino marcella marcelle marcello marcellus marcelo
marcia marco marcos marcus marek maren margaret margarete margarett margaretta margarette
margarita margie margo margot margret marguerite maria mariah mariam marian mariana mariane
marianna marianne mariano maribel maricarmen maricela marie mariela mariella marielle marietta
marika marilie marilou marilu marilyn marilyne marina mario marion marisa marisol marissa
marita maritza marius marjolaine marjorie marjory markus marla marlee marleen marlen marlena
marlene marley marlo marlon marsha marta martha marthe martin martina martine martino marty
marut marvin marwin mary maryam maryann maryjane maryse massimiliano massimo mateo mateus
mateusz mathew mathias mathilda mathilde matias matilda matilde matt matteo matthew matthias
matthieu matti mattie maude maudie maura maureen maurice mauricio maurine maurizio mavis
mawuena mawusi maxie maxime maximilian maximiliano maximilien maximillia maximillian maximo
maxine maya maybell maybelle maye maymie maynard mayoor mayra mayte mazie mckayla mckenna
mckenzie meagan meaghan meena meenakshi meera megan megane meggie meghan meghana meghnad
meghnath mehmet mehul mei mekhi melania melanie melany melek melike melina melinda melis melisa
melisande melissa mellie melodie melvin melvina melyna melyssa menaka menka meredith merritt
mert mertie merve mervin meryem mia micaela micah michael michaela michale micheal michel
michele michelle miguel mikayla mike mikel mila mildred milena milford millicent milo milton
minakshi mindy minerva minh minho minji minjun minnie mira mirac miranda miray mirco mireille
mirella mireya miriam mirko misael mitch mitchel mitchell mittie modesta modesto mohamed
mohammad mohammed mohan mohana mohinder mohini mohit moira moise moises mollie molly mona
monica monika monique monroe monserrat monserrate montgomery morena morgan morgana moriah
moritz morris morten mortimer morton moses moshe mossie mozell mozelle muhammad muhammed mukesh
mukul murat muriel murray musa mustafa muyiwa mya myah mylene myles myra myriam myrl myrna
myron myrtice myrtie myrtis myrtle nadia nadine nagabhushanam naina nakia nalini nancy nanda
nandini naoki naomi naomie narayan narciso narendra narinder nasir nasrullah natale natalia
natalie natalina nataniel natasha nate nathalie nathan nathanael nathanial nathaniel nathen
naveen navin nayeli neal ned nedra neeraj neha neil nelda nella nelle nelli nellie nels nelson
neoma neva nevin ngozi nguyet nia niamh nicholas nicholaus nichole nicklaus nickolas nico
nicola nicolai nicolas nicole nicolette niels nigel nikhil nikita nikki nikko niko nikola
nikolai nikolas nimakoah nimit nina nino niranjan nirbhay niro nisa nisha nishant nitin nnamdi
noah noel noelia noelle noemi noemie noemy nola nolan noor nora norbert norberto norene norina
norma norman normand norris norval norwood nour nya nyah nyasia obiageli obinna obioma oceane
octavia octavio odell odessa odetta odette odilia ofelia oisin ojaswini olaf olaide olamide
olen oleta olga olimpia olin oliver olivia olivier oliviero ollie olu olufunmi olumide
oluwaseun oluwaseyi oluwunmi olympe omana omar omari omawunmi omero omolara onome onoriode onur
oormila opalina ophelia ophelie orazio oren oriana orie orin orion orland orlando orpha orrin
orsola ortensia orville osbaldo osborne oscar oskar osvaldo oswald oswaldo otho otilia otis
ottilie ottis otto owen ozella pablo padma padraig palma pam pamela pankaj paola paolo
paramartha parth parvati pascale pasquale patrice patricia patricio patrick patrizia patrizio
patsy patti paul paula paule paulette paulina pauline paulo paxton payton pearlie pearline
pedro peggie peggy pelagia penelopa penelope pepe perceval percival percy perla perrine pete
peter petra petronilla petronille peyton phil philip philippe phillip phoebe phyllis pierre
pieter pietro pio piotr pippa pippo polly pooja poornima prachi pramila pranav pranay prasad
prasanna prateek prathamesh pratik praveen prayag preethi preeti preity prema presley preston
prisca priscilla priya priyala providenci puneet purnima purushottam pushti quentin quieta
quincy quinn quinten quinton rachael rachel rachele rachelle radha radhika rae raegan rafael
rafaela rafi rageshwari rageswari raheem rahel rahmi rahsaan rahul raimondo raina rajan
rajendra rajesh rajinder rajiv rakesh raleigh ralph ramaa ramesh rameshwar ramiro ramon ramona
randal randall randi randolf randolph randy rania ranjeet ranjit raoul raphael raphaelle raquel
rashad rashawn rasheed rasheedah rashid raul ravi raymond raymundo reagan reanna reba rebeca
rebecca rebeka rebekah reece regan reggie regina reginald regine reid reilly reina reinhold
remilekun remington renata renato renaud rene renee ressie retha retta reuben reva rex reyansh
reyes reymundo reyna reynold rhea rhett rhianna rhiannon rhoda rhonda rhys ria ricardo riccardo
richard richie richmond rickie ricky rico rigoberto riley rina rinaldo rishi rita ritesh ritika
ritu riya robb robert roberta roberto robin robyn rocco rochelle rocio roderick rodger rodney
rodolfo rodolphe rodrick rodrigo roel rogelio roger rohan rohana rohini rohit roisin roland
rolando rollin romain romeo romina romola romy ron ronald ronaldo ronnie ronny roosevelt rory
rosa rosalee rosalia rosalie rosalind rosalinda rosalyn rosamond rosanna rosario roscoe roselin
roseline roselyn rosemarie rosemary rosendo roser rosetta rosie rosina rosita roslyn rosmunda
ross rossie rotimi rowan rowena rowland roxane roxanne roy royce rozella ruben rubie rubina
rubye rudolf rudolph rudra rudy rufina rufus ruhi rukhmani rukmin rupert ruperto rupinder russ
russell ruth ruthe ruthie ryan ryann ryder rylan rylee ryleigh ryley saanvi saba sabina sabri
sabrina sabryna sachin sadia sadie sadye sahil saige saira sakura salih salim sallie sally
salma salome salomey salomon salomone salvador salvatore sam samanta samantha samara sameer
sami samir samira sammie sammy samson samuel samuele sandeep sandra sandrine sandro sanford
sania sanjana sanjay sansone santa santiago santina santino sanya saoirse sara sarada sarah
sarai sarala saraswati sarina sarisha sarla saroja sarvin sascha sasha satish satyen saurabh
sauveur savanah savina savion scarlett schuyler scott scottie scotty seamus sean sebastian
sebastiano sebastien sedrick sekinat selena selene selim selin selina selma selmer semih seojun
serafina serena sergi sergio seth seyi shaina shakira shakti shakuntala shalewa shalini shana
shane shanel shanelle shania shanice shanie shaniqua shaniya shankar shanna shannon shanon
shantanu shany shaquille sharda shari sharmila sharon shashi shashikala shaun shawn shawna
shaylee shayna shayne shaz sheela sheila sheldon shelia shelley shelly shemar sher sheri
sheridan sherman sherri sherry sherwood sheryl shirley shivakari shivani shobhana shresth
shresthi shreya shreyas shreyashi shridevi shrishti shruti shubha shubhaprada shwet shyann
shyanne sibel sibilla sibylle sid siddarth siddhant siddharth siddhran sidney sidonia sigismond
sigismondo sigmund sigrid sigurd silas silvana silvano silvia silvio simeon simisola simon
simona simone simran sinan siobhan sitara skyla skylar sloka smita sname sneha sofia sofie
soham solange soledad somnath sonam sonia sonja sonya sophia sophie soren spencer stacey stacy
stan stanford stanislas stanley stanton stefan stefania stefanie stefano steffen stella steph
stephan stephania stephanie stephany stephen stephon steve steven stevie stewart stuart subhash
subhashini subhasini subodh sucheta sudeva sue sujata sukanya suman sumaya sumayyah sumitra
sunil sunita suraj suresh surya suryakant suryakanta suryakantam susan susana susanna susanne
susheel sushil sushma susie suzanne sven swapnil swara swarnalata swati sweta sybilla syble
sydnee sydni sydnie sylvester sylvia tabitha taddeo tadeo tahlia takeshi talia tamara tami
tamia tamika tammy tania tanirika tanisha tanushree tanushri tanvi tanya tapan tara tari tarik
tariq tarun taryn tasha tatiana tatum tatyana tavares taya taylor teagan ted teddy tedi tej
tejas temitope teodor teodora teodoro terence teresa teri terrance terrell terrence terri
terrill terry tess tessa tessie tevin thad thaddeus thalia thea thelma theo theodor theodora
theodore theresa therese theresia theron thomas thora thurman thuy tia tiana tianna tierra
tiffany tillman tim timmothy timmy timoteo timothee timothy tina titilayo titilope tito titus
tobias tobiloba tobin toby todd toluwani tom tomas tomasa tomi tomiloba tommie tommy toni tony
tonya torey torrance torrey tracey traci travis travon tre tremaine tremayne trent trenton
tressa tressie treva trever trevion trevon trevor trey tricia trilochan trilochana trilok
trilokanath trilokesh triloki trinity trisha tristan tristian tristin triston trudie trycia
trystan tuan tunde tushar twila tyler tyra tyree tyreek tyrel tyrell tyrese tyrique tyrone
tyshawn tyson ubaldo uche udai udit ugo ujjawal ujjwal ulberto ulises uma umang umberto umut
upendra urbain urbano uriah uriel urmila ursula usha uttam uzodimma vaibhav vaidehi vaijayanthi
vaijayanti vaishnavi vaishno vaishvi valentin valentina valentino valeria valerie valery vallie
vance vanessa vania vanna vanya varalakshmi varun vasanti vasudev vasudeva vasudha vasundhara
vaughn veda vedang vedanga vedanshi velda vella velma velva vera verda verdie verena vergie
verla verlie vern verna verner vernice vernie vernon verona veronica veronika vicenta vicente
vicki vickie vicky victor victoria vidal vidhur vidhya vidur vidya vihaan vijay vikas vikram
viktor vilma vimal vimala vinay vince vincent vincenza vincenzo vinnie violante violette virgie
virgil virgilio virginia virginie vishal vishwamitra vito vitoria vittoria vittorio vivek vivi
vivian viviana viviane vivianne vivien vivienne vladimir vrinda vrund vyas waino wallace walter
walton wanda warren watson waylon wayne wei weldon wendell wendy werner wesley westley weston
whitney wilber wilbert wilbur wilburn wiley wilford wilfred wilfredo wilfrid wilhelm wilhelmina
wilhelmine willa willard willem willi william willie willis wilma wilmer wilton winfield
winifred winnifred winona winston woodrow wyatt wyman xander xavier xiaoming ximena xin xiomara
xochitl xzavier yadira yahya yakubu yamileth yance yaretzi yash yasin yasmeen yasmin yasmine
yazmin yesenia yessenia yetunde yogendra yogesh yoginder yolanda yolande yoona yoshiko yuki
yuna yunus yuri yusra yusuf yves yvette yvonne zac zaccaria zach zachariah zacharie zachary
zachery zack zackary zackery zahra zaid zainab zakary zander zane zaneta zara zaria zechariah
zehra zeke zelda zella zelma zena zetta zeynep zion zita zoe zoey zoie zoila zola zora zula
zulfikar
`);

/** Names that are also everyday words: hidden only with a capital, where a name fits. */
export const WORD_NAMES = list(`
abbey amber angel april art asha august autumn basil bella belle berry bill birdie blaise blake
blaze bliss blossom bo brandy brant brett brock brook brooks buck bud bunny cade candy carol
celeste chad chance charity chase cherry christian clay cliff clint coco colt cooper coy
crystal curt daisy dale dana dawn dean delta dev diamond dick dixie dolly don drake drew duke
dusty ebony ed faith fay faye fern flora ford forrest fox gale garnet gene gigi ginger glen
grace grant gray gunner guru guy harmony harper haven heath henna hope hunter iris ivory ivy
jackson jay jean jet jewel jo joy judge june justice kay kent king kiran kit kitty lance lane
lark lee lincoln lyric mac mack madge major mark marshall mason max melody mercedes mercy merle
miles miller mimi mina misty nat nick noble nova olive opal paige parker pat patience patty
pearl penny perry phoenix pierce piper poppy porter precious princess prudence queenie raj
raven ray reed reese rich rick river rob robbie rocky rod roman rose royal ruby rue rusty
saffron sage sandy savannah scarlet serenity shanti shea sienna sierra skip skye sonny star
sterling stone storm summer sunny tad tanner tate tiger trace tracy troy turner ty val van vic
viola violet wade walker ward will willow winnie winter wren
`);

/** Common surnames, hidden when they follow a first name typed without capitals. */
export const SURNAMES = list(`
adams ahmed ali allen anderson bailey baker banerjee begum bennett bhatt brooks campbell
chatterjee chen chopra chowdhury clark collins das davis desai diaz edwards evans flores garcia
gomez gonzalez gupta hall harris hernandez hill hossain hughes hussain iyer jackson jain
jenkins johnson jones joshi kapoor kaur khan kim kumar lewis lopez malhotra martinez mehta
mishra mitchell moore morales morris murphy nair nelson nguyen okafor ortiz park patel perez
peterson phillips pillai rahman ramirez rao reddy reyes richardson rivera roberts robinson
rodriguez rogers sanchez shah sharma simpson singh smith srinivasan stewart sullivan taylor
thomas thompson torres tran turner verma walker wang watson white williams wilson wong wright
yadav zhang
`);
