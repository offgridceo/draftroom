/* ============================================================================
   DRAFT ROOM — BILINGUAL SPELLCHECK LEXICON (ENGLISH & SPANISH)
   Place this file in the exact same directory as index.html
   ============================================================================ */

window.DRAFTROOM_LEXICON = (function () {
    const EN_MARKERS = new Set([
        "the","and","that","have","for","not","with","you","this","but","his","from","they","she","will","would",
        "there","their","what","about","which","when","make","like","just","know","take","into","your","some",
        "could","them","other","than","then","look","only","come","over","think","also","back","after","work",
        "first","well","even","want","because","these","give","most","is","are","was","were","been","being",
        "has","had","does","did","doing","made","making","going","gone","came","coming","took","taken","saw",
        "knew","known","thought","little","black","white","road","whip","drip","shadow","mode","night","street",
        "my","our","its","who","whom","whose","where","why","how","all","any","both","each","few","more","other",
        "such","no","nor","too","very","can","just","don't","should","now","ain't","gonna","wanna","gotta","bro"
    ]);

    const ES_MARKERS = new Set([
        "el","la","los","las","un","una","unos","unas","del","al","por","para","sin","sobre","entre","hasta",
        "desde","hacia","según","contra","tras","mediante","durante","que","qué","quien","quién","quienes","cual",
        "cuál","cuales","como","cómo","donde","dónde","cuando","cuándo","cuanto","cuánto","porque","porqué","pero",
        "sino","aunque","mientras","sí","ni","yo","tú","él","ella","ello","nosotros","nosotras","ustedes","ellos",
        "ellas","nos","les","mis","tus","sus","nuestro","nuestra","este","esta","estos","estas","ese","esa","esos",
        "esas","aquel","aquella","aquellos","aquellas","esto","eso","aquello","todo","toda","todos","todas","nada",
        "algo","alguien","nadie","otro","otra","otros","otras","mismo","misma","muy","más","menos","bien","mejor",
        "peor","mucho","mucha","muchos","muchas","poco","poca","pocos","pocas","siempre","nunca","jamás","también",
        "tampoco","aún","todavía","ahora","antes","después","luego","pronto","tarde","temprano","hoy","ayer","mañana"
    ]);

    const EN_WORDS_RAW = `
        a abandon abandoned abandoning ability able aboard about above abroad absence absent absolute absolutely
        absorb absorbed abstract absurd abuse academic accent accept acceptable acceptance accepted accepting access
        accessible accident accidental accidentally accommodate accompanied accompany accomplish accomplished
        accomplishment according accordingly account accountability accounted accounting accuracy accurate accurately
        accusation accuse accused accusing achieve achieved achievement achieving acid acknowledge acknowledged
        acknowledgment acquire acquired acquisition across act acted acting action active actively activist activity
        actor actress actual actually ad adapt adaptation adapted adapting add added adding addition additional
        additionally address addressed addressing adequate adjust adjusted adjustment administration administrative
        administrator admire admired admission admit admitted admitting adopt adopted adoption adult advance
        advanced advancement advancing advantage adventure advertising advice advise advised adviser advisor advocate
        affair affect affected affecting affection afford affordable afraid after afternoon afterward again against
        age aged agency agenda agent aggressive aggressively ago agree agreed agreeing agreement ahead aid aim aimed
        aiming air aircraft airline airport alarm album alcohol alert alien alike alive all allegation allege alleged
        alley alliance allow allowed allowing ally almost alone along alongside aloud already also alter altered
        alternative although altogether always amateur amazing ambition ambitious among amount ample analysis analyst
        analyze analyzed ancient and anger angle angry animal ankle anniversary announce announced announcement
        announcing annual annually another answer answered answering anticipate anxiety anxious any anybody anymore
        anyone anything anyway anywhere apart apartment apologize apology apparent apparently appeal appealed
        appealing appear appearance appeared appearing apple application applied apply applying appoint appointed
        appointment appreciate appreciated appreciation approach approached approaching appropriate appropriately
        approval approve approved approving approximately architect architecture area arena argue argued arguing
        argument arise arising arm armed armor army around arrange arranged arrangement array arrest arrested arrival
        arrive arrived arriving arrow art article artist artistic as ash aside ask asked asking asleep aspect
        assault assemble assembly assert assess assessment asset assign assigned assignment assist assistance
        assistant associate associated association assume assumed assuming assumption assure assured athlete athletic
        atmosphere atom attach attached attachment attack attacked attacker attacking attempt attempted attempting
        attend attendance attended attending attention attitude attorney attract attracted attracting attraction
        attractive attribute audience audio audit aunt author authority authorize authorized auto automatic
        automatically autumn available avenue average avoid avoided avoiding awake award awarded aware awareness
        away awesome awful awkward baby back background backward backwards bacon badge badly bag bake balance
        balanced ball balloon ban band bank banker banking bankruptcy bar bare barely barrel barrier base baseball
        based basic basically basis basket basketball bat bath bathroom battery battle bay be beach beam bean bear
        beard beast beat beaten beating beautiful beautifully beauty became because become becomes becoming bed
        bedroom beef beer before began begin beginning begun behalf behave behavior behind being belief believe
        believed believer believing bell belly belong belonged belonging below belt bench bend beneath benefit
        benefited beside besides best bet betray betrayed better between beyond bias bicycle bid big bigger biggest
        bike bill billion bind biological biology bird birth birthday bit bite bitter black blade blame blamed
        blank blanket blast blaze bleed blend bless blessed blind blink block blocked blocking blonde blood bloody
        blow blowing blown blue board boat body boil bold bomb bond bone bonus book boom boost boot border bore
        bored boring born borrow borrowed boss both bother bothered bottle bottom bought bounce bound boundary bow
        bowl box boy boyfriend brain brake branch brand brave bread break breakfast breaking breast breath breathe
        breathing breeze brick bride bridge brief briefly bright brilliant bring bringing broad broadcast broke
        broken bro brother brought brown brush bubble bucket buddy budget bug build builder building built bullet
        bunch burden bureau burn burned burning burst bury bus bush business busy but butter button buy buyer
        buying by cabin cabinet cable cadence cafe cage cake calculate calculated calculation call called calling
        calm camera camp campaign campus can cancel canceled cancer candidate candle candy canvas cap capability
        capable capacity capital captain capture captured car carbon card care career careful carefully careless
        cargo carpet carry carrying cart case cash casino cast castle casual cat catalog catch catching category
        cattle caught cause caused causing caution cave cease ceiling celebrate celebrated celebration celebrity cell
        cement center central century ceremony certain certainly chain chair chairman challenge challenged challenging
        chamber champion championship chance change changed changing channel chaos chapter character characteristic
        characterize charge charged charging charity charm chart chase chased cheap check checked checking cheek
        cheer cheese chef chemical chest chicken chief child childhood children chill chin chip chocolate choice
        choose choosing chorus chose chosen chronic church cigarette cinema circle circuit circumstance citizen
        city civil civilian claim claimed claiming class classic classical classroom clean cleaned cleaning clear
        clearly clerk click client cliff climate climb climbed climbing clinic clip clock close closed closely
        closer closest closing cloth clothes clothing cloud clout club clue cluster coach coal coast coat code
        coffee cognitive coil coin cold collapse collar colleague collect collected collection collective collector
        college colonial color column combat combination combine combined come comedy comfort comfortable coming
        command commander comment commercial commission commit commitment committed committee common commonly
        communicate communication community company comparable compare compared comparing comparison compel
        compelling compensate compensation compete competing competition competitive competitor complain complaint
        complete completely complex complexity compliance complicated component compose composed composer composition
        comprehensive compromise computer concentrate concentration concept concern concerned concerning concert
        conclude conclusion concrete condition conduct conducted conference confess confidence confident confirm
        confirmed conflict confront confusion congress congressional connect connected connection conscious
        consciousness consensus consequence consequently conservative consider considerable considerably
        consideration considered considering consist consistent consistently constant constantly constitute
        constitution constitutional construct construction consult consultant consume consumer consumption contact
        contain contained containing container contemporary content contest context continue continued continuing
        continuous contract contrast contribute contributed contribution control controlled controlling controversial
        controversy convenience convention conventional conversation conversion convert convinced convincing cook
        cookie cooking cool cooperate cooperation coordinate cop cope copy core corn corner corporate corporation
        correct correctly correlation correspondent corresponding cost costly cotton couch could council counsel
        counselor count counted counter counterpart countless country county couple courage course court cousin
        cover coverage covered covering cow crack craft crash crazy cream create created creating creation creative
        creativity creature credibility credit crew crime criminal crisis criteria criterion critic critical
        criticism criticize crop cross crowd crucial cruel cruise crush cry crystal cultural culture cup curious
        current currently curriculum curtain curve custom customer cut cute cycle cypher dad daily damage damaged
        dance dancer dancing danger dangerous dare dark darkness data database date daughter dawn day dead deadline
        deadly deal dealer dealing dear death debate debt decade decent decide decided decision deck declare
        declared decline declined decorate decrease dedicated deep deeply defeat defend defendant defense defensive
        deficit define defined definitely definition degree delay delayed deliberate deliberately delicate deliver
        delivered delivery demand democracy democrat democratic demonstrate demonstrated demonstration denial
        denied deny departing department departure depend dependent depending depict deposit depression depth
        deputy derive describe described description desert deserve deserved design designated designer desire desk
        desperate desperately despite destroy destroyed destruction detail detailed detect detective determination
        determine determined develop developed developer developing development device devil devote dialogue diamond
        diary dictionary did die died difference different differently difficult difficulty dig digital dignity
        dimension dining dinner direct directed direction directly director dirt dirty disagree disappear
        disappointed disappointing disaster discipline disclose discount discourage discover discovered discovery
        discrimination discuss discussed discussing discussion disease dish dismiss disorder display dispute
        distance distant distinct distinction distinguish distribute distribution district disturb diverse diversity
        divide divided division divorce do doctor doctrine document documentary does dog dollar domain domestic
        dominant dominate dominated donate donation done door double doubt down downtown dozen draft drag drama
        dramatic dramatically draw drawing drawn dream dress dressed drift drink drinking drip dripping drive
        driven driver driving drop dropped dropping drug drum drunk dry due during dust duty dynamic each eager
        ear early earn earned earning earnings earth ease easily east eastern easy eat eating echo economic
        economics economist economy edge edit edited editing edition editor educate education educational educator
        effect effective effectively efficiency efficient effort egg eight either elaborate elderly elect election
        electric electrical electricity electronic element elementary eliminate elite else elsewhere email embrace
        emerge emerged emergence emergency emission emotion emotional emphasis emphasize empire employ employee
        employer employment empty enable encounter encourage encouraged encouraging end ended ending endless
        endorse enemy energy enforce enforcement engage engaged engagement engine engineer engineering enhance
        enjoy enjoyed enjoying enormous enough ensure enter entered entering enterprise entertainment enthusiasm
        entire entirely entitle entity entrance entry envelope environment environmental episode equal equally
        equipment equivalent era error escape especially essay essential essentially establish established
        establishment estate estimate estimated eternal ethics ethnic european evaluate evaluation even evening
        event eventually ever every everybody everyday everyone everything everywhere evidence evident evil
        evolution evolve evolved exact exactly exam examination examine examined example exceed excellent except
        exception excessive exchange excite excited excitement exciting exclude executive exercise exhaust exhibit
        exhibition exist existed existence existing exit exotic expand expanded expanding expansion expect
        expectation expected expecting expense expensive experience experienced experiment experimental expert
        expertise explain explained explaining explanation explode explore explosion expose exposed exposure
        express expressed expression extend extended extension extensive extent external extra extraordinary
        extreme extremely eye fabric face faced facing fact factor factory faculty fade fail failed failing failure
        fair fairly faith fall fallen falling false fame familiar family famous fan fantasy far farm farmer
        fashion fast faster fat fatal fate father fault favor favorable favorite fear feather feature featured
        federal fee feed feedback feel feeling fell fellow female fence festival fewer fiber fiction field fifteen
        fifth fifty fight fighter fighting figure figured file fill filled filling film final finally finance
        financial find finding fine finger finish finished finishing fire firm firmly first fiscal fish fist fit
        fitness five fix fixed flag flame flash flat flavor flee flesh flex flexibility flexible flight flip float
        floor flow flower fluid fly flying focus focused focusing fold folk follow followed following food fool
        foot football for forbid force forced forces forcing forecast foreign forest forever forget forgive forgot
        forgotten form formal format formation former formerly formula forth fortune forty forward found foundation
        founder four fourth frame framework free freedom freely freeze frequency frequent frequently fresh friend
        friendly friendship from front frontier frustrate frustration fuel full fully fun function functional
        fundamental fundamentally funding funeral funny fur furniture furthermore future gain galaxy gallery game
        gang gap garage garden garlic gas gate gather gathered gathering gaze gear gender gene general generally
        generate generated generation generous genetic genius genre gentle gentleman genuine genuinely gesture get
        getting ghost giant gift gifted girl girlfriend give given giving glad glance glass glimpse global globe
        glory glove go goal goat god gold golden golf gone good goodbye goods governance government governor grab
        grabbed grace grade gradually graduate graduation grain grand grandfather grandmother grant granted grass
        grateful grave gray great greater greatest greatly green greet grey grief grind grip grocery ground group
        grow growing grown growth guarantee guard guess guest guide guideline guilt guilty guitar gun guy habit
        habitat hair half hall hallway hand handed handful handle handled handling handsome hang hanging happen
        happened happening happy harbor hard hardly harm harmony harsh hat hate have having hazard he head headache
        headline headquarters health healthy hear heard hearing heart heat heaven heavily heavy heel height held
        hell hello help helped helpful helping hence her herb here heritage hero hesitate hey hidden hide high
        higher highest highlight highly highway hill him himself hip hire hired his historian historic historical
        history hit hold holder holding hole holiday holy home homeless homework honest honestly honey honor hope
        hopeful hopefully horizon horror horse hospital host hostile hot hotel hour house household housing how
        however huge human humanity humor hundred hungry hunt hunter hurry hurt husband hypothesis ice idea ideal
        identification identify identifying identity ie if ignore ignored ignoring ill illegal illness illustrate
        image imagination imagine immediate immediately immigrant immigration impact implement implementation
        implication imply import importance important importantly impose impossible impress impression impressive
        improve improved improvement in incentive incident include included including income incorporate increase
        increased increases increasing increasingly incredible indeed independence independent index indicate
        indicated indication individual industrial industry inevitable inevitably infant infection inflation
        influence influential inform informal information ingredient inherent initial initially initiative injure
        injury inner innocent innovation innovative input inquiry insect inside insight insist inspire inspired
        install instance instant instead instinct institutional instruction instructor instrument insurance intact
        integrate integration intellectual intelligence intelligent intend intended intense intensity intention
        interaction interest interested interesting internal international internet interpret interpretation
        interrupt interval intervention interview into introduce introduced introduction intro invade invasion
        invest investigate investigation investigator investment investor invisible invite invited involve involved
        involvement iron island isolate isolated issue it item its itself jacket jail jam jar jaw jazz jeans jet
        job join joined joining joint joke journal journalism journalist journey joy judge judgment juice jump
        jungle junior jury just justice justify keep keeping kept key kick kid kill killed killer killing kind
        king kingdom kiss kitchen knee knew knife knock know knowledge known lab label labor laboratory lack
        ladder lady lake lamp land landing landscape lane language lap laptop large largely laser last late lately
        later latest latter laugh laughter launch launched law lawn lawsuit lawyer lay layer lazy lead leader
        leadership leading leaf league lean learn learned learning least leather leave leaving lecture left leg
        legacy legal legend legislation legislative legislator legitimate lemon length lens less lesson let letter
        level liberal liberty library license lie life lifestyle lift light like likelihood likely limit limitation
        limited line link lion lip liquid list listen listened listening literally literary literature little live
        lived lively living load loan local locate located location lock locked log logic logical lonely long
        longer look looked looking loose lose losing loss lost lot lots loud love loved lovely lover low lower
        loyal loyalty luck lucky lunch lung luxury lyric lyrics machine mad magazine magic mail main mainly
        maintain maintained maintenance major majority make maker making male mall man manage managed management
        manager manner manufacturer manufacturing many map margin mark marked market marketing marriage married
        marry mask mass massive master match mate material math matter mature maximum may maybe mayor me meal
        mean meaning meaningful meanwhile measure measurement meat mechanic mechanism media medical medication
        medicine medium meet meeting melody member membership memory menace mental mentally mention mentioned
        menu mere merely mess message metal meter method middle midnight might military milk million mind mine
        mineral minimal minimum minister ministry minor minority minute miracle mirror miss missed missing mission
        mistake mix mixed mixture mobile mode model moderate modern modest modify mom moment money monitor month
        mood moon moral more moreover morning mortgage most mostly mother motion motivate motivation motor mount
        mountain mouse mouth move moved movement movie much multiple murder muscle museum music musical musician
        must mutual my myself mystery myth nail naked name named namely narrative narrow nation national native
        natural naturally nature near nearby nearly neat necessarily necessary necessity neck need needed needs
        negative negotiate negotiation neighbor neighborhood neither nerve nervous net network neutral never
        nevertheless new newly news newspaper next nice night nightmare nine no nobody nod noise none nonetheless
        nor normal normally north northern nose not note notebook nothing notice noticed notion novel now nowadays
        nowhere nuclear number numerous nurse nut object objective obligation observation observe observed observer
        obtain obvious obviously occasion occasional occasionally occupation occupy occur occurred occurring ocean
        odd odds of off offense offensive offer offered offering office officer official often oil okay old older
        olympic on once one ongoing online only onto open opened opening operate operating operation operator
        opinion opponent opportunity oppose opposed opposite opposition option or orange orbit order ordinary
        organ organic organization organize organized orientation origin original originally other others otherwise
        ought our ourselves out outcome outdoor outer outline output outside outro outstanding over overall
        overcome overlook overnight own owned owner ownership pace pack package page paid pain painful paint
        painter painting pair palace pale palm pan panel panic paper parade parent park parking part participant
        participate participation particular particularly partly partner partnership party pass passage passed
        passing passenger passion past path patience patient pattern pause pay payment peace peak peer pen
        penalty pencil people pepper per perceive percentage perception perfect perfectly perform performance
        perhaps period permanent permission permit person personal personality personally perspective persuade
        pet phase phenomenon philosophy phone photo photograph photographer phrase physical physically physician
        piano pick picked picture pie piece pig pile pill pilot pin pink pioneer pipe pitch place placed plain
        plan plane planet planning plant plastic plate platform play player playing please pleasure plenty plot
        plus pocket poem poet poetry point pointed police policy political politically politician politics poll
        pollution pool poor pop popular popularity population porch port portion portrait pose position positive
        possess possibility possible possibly post pot potato potential potentially pound pour poverty powder
        power powerful practical practice pray prayer precise precisely predict predictable prediction prefer
        preference pregnancy pregnant preparation prepare prepared presence present presentation preserve president
        presidential press pressure pretend pretty prevent previous previously price pride priest primarily
        primary prime principal principle print prior priority prison prisoner privacy private privilege prize
        pro probably problem procedure proceed process produce producer product production profession professional
        professor profile profit program progress project prominent promise promised promote promotion prompt
        proof proper properly property proportion proposal propose proposed prosecution prosecutor prospect protect
        protection protein protest proud prove proved provide provided provider province provision psychological
        psychologist psychology public publication publicly publish published publisher pull pulled pulling pulse
        pump punch punish punishment purchase pure purpose pursue push pushed putting qualify quality quantity
        quarter queen question quick quickly quiet quietly quit quite quote race racial racism radical radio
        rail rain raise raised raising random range rank rap rapper rapid rapidly rare rarely rate rather ratio
        raw reach reached reaching react reaction read reader reading ready real reality realize realized really
        realm rear reason reasonable recall receive received recent recently reception recipe recognition
        recognize recognized recommend recommendation record recorded recording recover recovery recruit red
        reduce reduced reduction refer reference reflect reflection reform refuse regard regarding regardless
        regime region regional register regular regularly regulate regulation reinforce reject relate related
        relation relationship relative relatively relax release released relevant relief relieve religion
        religious rely remain remained remaining remark remarkable remember remind remote remove removed repeat
        repeatedly replace replaced reply report reported reporter reporting represent representation
        representative republic reputation request require required requirement rescue research researcher
        resemble reservation reserve resident resist resistance resolution resolve resort resource respect
        respond response responsibility responsible rest restaurant restore restrict restriction result resulting
        retain retire retired retirement return returned returning reveal revealed revenue reverse review
        revolution revolutionary reward rhythm rhyme rice rich rid ride rider ridge rifle right ring riot rise
        rising risk river road rock rocket role roll romantic roof room root rope rough roughly round route
        routine row royal rub ruin rule run running rural rush russian sad safe safety sail sake salad salary
        sale salt same sample sanction sand satellite satisfaction satisfy sauce save saved saving say saying
        scale scandal scared scary scenario scene schedule scheme scholar scholarship school science scientific
        scientist scope score scream screen screenplay script sea seal search season seat second secret secretary
        section sector secure security see seed seek seem seemed seems seen segment seize select selection self
        sell selling senate senator send sending senior sense sensitive sentence separate sequence series serious
        seriously servant serve served service session set setting settle settlement seven several severe sex
        sexual shade shadow shake shall shape share shared sharp she sheet shelf shell shelter shift shine ship
        shirt shock shoe shoot shooting shop shopping shore short shortly shot should shoulder shout show showed
        showing shown shut sick side sigh sight sign signal significance significant significantly silence silent
        silver similar similarly simple simply sin since sing singer single sink sir sister sit site situation
        six size ski skill skin sky slave sleep slice slide slight slightly slip slow slowly small smaller smart
        smell smile smoke smooth snap snow so soap soccer social society soft software soil solar soldier solid
        solution solve solved some somebody somehow someone something sometimes somewhat somewhere son song soon
        sorry sort soul sound soup source south southern space spare speak speaker special specialist species
        specific specifically speech speed spend spending spent sphere spin spirit spiritual split spoke spoken
        sponsor sport spot spread spring square squeeze stability stable staff stage stair stake stand standard
        standing star stare start started starting state statement station status stay stayed staying steady
        steal steel steep stem step stick still stir stock stomach stone stop stopped storage store storm story
        storytelling straight strange stranger strategic strategy stream street strength strengthen stress stretch
        strict strictly strike string strip stroke strong strongly structure struggle student studio study stuff
        stupid style subject submit subsequent substance substantial succeed success successful successfully such
        sudden suddenly suffer suffering sufficient sugar suggest suggested suggestion suicide suit summer summit
        sun super superior supply support supporter suppose supposed sure surely surface surgery surprise
        surprised surprising surprisingly surround surrounding survey survival survive survivor suspect sustain
        swear sweep sweet swim swing switch symbol symptom system table tackle tail take taken taking tale talent
        talk talked talking tall tank tap tape target task taste tax taxpayer tea teach teacher teaching team tear
        technical technique technology teen teenager telephone television tell telling temperature temporary ten
        tend tendency tennis tension tent term terms terrible territory terror terrorism terrorist test testify
        testimony text than thank thanks that the theater their them theme themselves then theory therapy there
        therefore these they thick thin thing think thinking third thirty this those though thought thousand
        threat threaten three throat through throughout throw thus ticket tide tie tight time tiny tip tire tired
        tissue title to tobacco today toe together tomorrow tone tongue tonight too tool tooth top topic total
        totally touch tough tour tournament toward towards tower town toy trace track trade tradition traditional
        traffic tragedy trail train training transfer transform transition translate transportation trap trash
        travel treat treatment treaty tree tremendous trend trial tribe trick trigger trip troop trouble truck
        true truly trust truth try trying tube tune tunnel turn turned turning twelve twenty twice twin twist two
        type typical typically ugly ultimate ultimately unable uncle under undergo understand understanding
        unfortunately uniform union unique unit universe university unknown unless unlike unlikely until unusual
        up upon upper urban urge us use used useful user usual usually utility vacation valley valuable value
        variable variation variety various vary vast vegetable vehicle venture version versus very vessel veteran
        via victim victory video view viewer village violate violation violence violent virtually virtue virus
        visible vision visit visitor visual vital voice volume volunteer vote voter vs vulnerable wage wait
        waited waiting wake walk walked walking wall wander want wanted wanting war warm warn warning wash waste
        watch watched watching water wave way we weak weakness wealth wealthy weapon weaponizing wear weather
        wedding week weekend weekly weigh weight welcome welfare well west western wet what whatever wheel when
        whenever where whereas wherever whether which while whip whisper white who whoever whole whom whose
        why wide widely wife wild will willing win wind window wine wing winner winter wipe wire wisdom wise wish
        with withdraw within without witness woman women wonder wonderful wood wooden word work worked worker
        working works world worried worry worse worst worth would wound wrap write writer writing written wrong
        wrote yard yeah year yellow yes yesterday yet you young your yours yourself youth zone
    `;

    const ES_WORDS_RAW = `
        a abajo abandonar abierto abierta abrir absoluto absoluta abuelo abuela acabar acaso aceptar acercar
        acompañar acordar actitud actividad acto actual actualmente actuar acuerdo adelante además adentro adiós
        administración afirmar agua ahí ahora aire al alcanzar alejar alemán alemana algo alguien alguno alguna
        algunos algunas allá allí alma alto altura amar ambiente ambos americana americano amigo amiga amigos
        amigas amor amplio andar animal ante anterior antes anunciar añadir año años aparecer apartar apenas
        aplicar apoyar aprender aprovechar aquel aquello aquella aquellos aquellas aquí arma armas arriba arte
        artículo asegurar así aspecto asunto atención atrás aumentar aún aunque autoridad avanzar ayudar ayer
        azul bajar bajo banco barrio base bastante beber bien blanco blanca boca brazo breve buen buena bueno
        buenos buenas buscar caballero caballo cabeza cabo cada cadena caer café calle calma calor cama cambiar
        cambio caminar camino campaña campo cantar cantidad capaz capital capítulo cara carácter carne carrera
        carta casa casi caso causa celebrar central centro cerca cerrar chico chica cielo ciento cierto cinco cine
        circunstancia ciudad civil claro clara clase coche coger colocar color comentar comenzar comer como cómo
        compañero compañera compañía completo completa comprar comprender común comunicación con concepto
        conciencia concreto condición conducir conjunto conocer conocimiento consecuencia conseguir conservar
        considerar consistir construir contacto contar contener contestar continuar contra contrario control
        convencer convertir corazón correr corresponder corriente cortar cosa cosas costumbre crear crecer creer
        crisis cruzar cuadro cual cuál cualquier cuando cuándo cuanto cuánto cuarto cubrir cuenta cuerpo cuestión
        cuidado cumplir dar dato datos de deber decisión decir declarar dedicar dedo defender defensa dejar del
        demás demasiado demostrar dentro depender derecho desaparecer desarrollar desarrollo desconocer descubrir
        desde desear deseo despertar después destino detener determinar día días diario diez diferencia diferente
        difícil dinero dios dirección directo dirigir disponer distancia distinto diverso doble doctor dolor don
        donde dónde dormir dos duda durante duro e echar económico edad efecto ejemplo el él ella ellas ello
        ellos empezar emplear empresa en encantar encontrar encuentro energía enfermedad enfermo enorme enseñar
        entender enterar entonces entrar entre entregar época equipo escapar escribir escritor escrito escuchar
        escuela ese eso esa esos esas esfuerzo espacio español española especial especie esperar espíritu
        establecer estado estar este esto esta estos estas estilo estudiar estudio etapa europa europeo evitar
        exacto exigir existir éxito experiencia explicar expresión extender exterior extranjero extraño extremo
        fácil faltar familia familiar famoso fenómeno fiesta figura fijar fin final físico flor fondo forma formar
        francés francia frente frío fuego fuera fuerte fuerza función funcionar fundamental futuro ganar general
        gente gesto gobierno golpe gracia gran grande grave gritar grupo guardar guerra gustar gusto haber
        habitación hablar hacer hacia hallar hasta hecho hermana hermano hermoso hermosa hija hijo historia
        histórico hombre hombro hora hoy humano idea iglesia igual imagen imaginar impedir imponer importancia
        importante importar imposible incluir incluso indicar individuo información informar inglés iniciar inmenso
        insistir instante intentar interés interesar interior internacional introducir ir izquierda jamás jefe
        joven juego jugador jugar juicio junto justo la labio lado lanzar largo las le leer lejos lengua lento
        les letra levantar ley libertad libre libro limitar línea lista listo llamar llegar llenar llevar lo loco
        lograr los lucha luchar luego lugar luz madre mal malo mandar manera mano mantener mañana mar marcar
        marcha marchar marido más masa matar materia material máximo mayor mayoría me mediante médico medida
        medio mejor memoria menor menos menudo mercado merecer mes mesa meter método mi mientras mil militar
        millón mirar mismo misma mitad modelo moderno modo momento moral morir mostrar motivo mover movimiento
        muchacho mucho mucha muchos muchas muerte muerto mujer mundial mundo música muy nacer nacional nada nadie
        natural naturaleza necesario necesidad necesitar negar negro negra ni ningún ninguno ninguna niña niño
        niños niñas no noche nombre normal norte nos nosotros nosotras notar noticia nuevo nueva número nunca o
        objeto obligar obra observar obtener ocasión ocupar ocurrir oficial ofrecer oído oír ojo ojos olvidar
        operación opinión orden organizar origen oscuro oscura otro otra otros otras paciente padre pagar página
        país palabra palabras papel par para parar parecer pared pareja parte participar particular partir pasado
        pasar paso paz pecho pedir película peligro pelo pena pensamiento pensar peor pequeño pequeña perder
        perfecto periódico periodista permanecer permitir pero persona personas personaje personal pertenecer
        pesar peso pie piedra piel pierna piso placer plan plantear plaza pleno población pobre poco poca pocos
        pocas poder policía política político poner por porque porqué poseer posibilidad posible práctica práctico
        precio preciso preferir pregunta preguntar preparar presencia presentar presente presidente pretender
        primer primero primera principal principio privar probable problema proceso producir producto profesional
        profesor profundo programa pronto propio provocar próximo proyecto prueba publicar pueblo puerta pues
        puesto punto puro que qué quedar querer quien quién quienes quitar quizá quizás radio rápido rato razón
        real realidad realizar recibir reciente recoger reconocer recordar recorrer recuerdo recuperar reducir
        referir régimen regresar relación religioso repetir representar resolver responder respuesta resto
        resultado resultar reunir revista rey rico riesgo río rodear rojo romper ropa rostro saber sacar sala
        salida salir sangre seco sector seguir según segundo seguridad seguro seis semana semejante señalar señor
        sensación sentar sentido sentimiento sentir separar ser serie serio servicio servir sexo sexual si sí
        siempre siete siglo significar siguiente silencio simple sin sino sistema sitio situación sobre social
        sociedad sol solo sólo solución sombra someter sonar sonreír sonrisa sorprender sostener su subir suceder
        suelo sueño suerte suficiente sufrir sujeto superior suponer surgir sus tal también tampoco tan tanto
        tarde tarea te técnica técnico televisión tema temer tender tener teoría tercer tercero terminar término
        texto tiempo tierra tipo tirar título tocar todavía todo toda todos todas tomar tono total trabajar
        trabajo traer tras tratar tres tu tú último última un una uno unos unas usar uso usted ustedes utilizar
        vaciar vacío valer valor varios vecino veinte velocidad vender venir ventana ver verano verdad verdadero
        verde vestir vez viaje vida viejo viento violencia vista vivir vivo volver voz vuelta y ya yo zona
        muñeca muñecas ensayando caminatas gestos sonrisas portada espejo soñando reflejo pasarela cegada
        complejo subiendo bailes redes supervisión expuesta viejos intenciones puercas presentó estrellas
        hermosa sabes favoritas saberlo compartía mercados ocultos oscura envían guiones encargo deseos basura
        bajas mirada figura paterna graban diario atrapa ratón trauma hiberna archivos fría juzgan calma interna
        muestres emoción destellos inocencia presos transmisión distribución tantos menores acumulando heridas
        rabia monstruos intactos almas partidas nombres perdona
    `;

    const EN_TYPOS = {
        "mispelled": "misspelled",
        "mispell": "misspell",
        "mispelling": "misspelling",
        "writting": "writing",
        "workpasce": "workspace",
        "workspcae": "workspace",
        "partiular": "particular",
        "syllabels": "syllables",
        "imagingin": "imagining",
        "shoudl": "should",
        "shouldnt": "shouldn't",
        "cant": "can't",
        "dont": "don't",
        "wont": "won't",
        "didnt": "didn't",
        "doesnt": "doesn't",
        "isnt": "isn't",
        "arent": "aren't",
        "wasnt": "wasn't",
        "werent": "weren't",
        "teh": "the",
        "adn": "and",
        "taht": "that",
        "tha": "that",
        "tunderstand": "understand",
        "strenght": "strength",
        "strenghts": "strengths",
        "recieve": "receive",
        "beleive": "believe",
        "acheive": "achieve",
        "seperate": "separate",
        "definately": "definitely",
        "occured": "occurred",
        "untill": "until",
        "wich": "which",
        "becuase": "because",
        "beacuse": "because",
        "alot": "a lot",
        "nantive": "native",
        "obvousy": "obviously",
        "mantioned": "mentioned",
        "exmaple": "example",
        "exmaples": "examples",
        "fature": "feature",
        "fatures": "features",
        "langauge": "language",
        "funtion": "function",
        "funciton": "function",
        "retun": "return",
        "reutrn": "return",
        "tommorow": "tomorrow",
        "tommorrow": "tomorrow",
        "wierd": "weird",
        "freind": "friend",
        "thier": "their",
        "whcih": "which",
        "becasue": "because",
        "truely": "truly",
        "arguement": "argument",
        "occurence": "occurrence",
        "necesary": "necessary",
        "neccessary": "necessary",
        "accomodate": "accommodate",
        "embarass": "embarrass",
        "rythm": "rhythm",
        "rhymeing": "rhyming",
        "exapnsion": "expansion",
        "seocnd": "second",
        "rpevent": "prevent",
        "soemtimes": "sometimes",
        "unecessary": "unnecessary"
    };

    const ES_TYPOS = {
        "compartia": "compartía",
        "fria": "fría",
        "distribucion": "distribución",
        "cancion": "canción",
        "corazon": "corazón",
        "razon": "razón",
        "tambien": "también",
        "despues": "después",
        "aqui": "aquí",
        "asi": "así",
        "dia": "día",
        "dias": "días",
        "todavia": "todavía",
        "habia": "había",
        "tenia": "tenía",
        "sabia": "sabía",
        "queria": "quería",
        "podia": "podía",
        "decia": "decía",
        "venia": "venía",
        "dormia": "dormía",
        "hacia": "hacía",
        "policia": "policía",
        "musica": "música",
        "pagina": "página",
        "numero": "número",
        "ultimo": "último",
        "unico": "único",
        "facil": "fácil",
        "dificil": "difícil",
        "arbol": "árbol",
        "carcel": "cárcel",
        "angel": "ángel"
    };

    const enSet = new Set(EN_WORDS_RAW.trim().split(/\s+/));
    const esSet = new Set(ES_WORDS_RAW.trim().split(/\s+/));

    return {
        enMarkers: EN_MARKERS,
        esMarkers: ES_MARKERS,
        en: enSet,
        es: esSet,
        enArray: Array.from(enSet),
        esArray: Array.from(esSet),
        enTypos: EN_TYPOS,
        esTypos: ES_TYPOS
    };
})();
