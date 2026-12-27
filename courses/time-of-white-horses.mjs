// The numbered stops belong to this guide. The English text groups titled
// episodes into three Books, and pagination varies across print and EPUB.
export const horses = {
  id: 'time-of-white-horses',
  title: 'Time of White Horses',
  author: 'Ibrahim Nasrallah',
  edition: 'For Nancy Roberts’s English translation, published by AUC Press and reissued by Hoopoe. If headings or numbering differ, estimate each fraction within the named Book and finish the episode you’re reading.',
  alt: 'A white mare lifts a foreleg beneath a crescent moon, with olive terraces and a limestone village behind her.',
  sources: [
    { title: 'AUC Press · English editions and translator', url: 'https://aucpress.com/9789774167577/' },
    { title: 'Hoopoe edition · Contents and opening sample on Kobo', url: 'https://www.kobo.com/us/en/ebook/time-of-white-horses' },
    { title: 'Nancy Roberts translation · Searchable preview on Google Books', url: 'https://books.google.com/books?id=EybxCwAAQBAJ' },
    { title: 'Amira Abd El-Khalek · Nasrallah on interviewing Palestinian elders', url: 'https://arablit.org/2012/11/17/ibrahim-nasrallah-on-writing-palestine-and-flying-with-two-wings/' },
    { title: 'Nora Parr · Nasrallah on characters, footnotes and oral history', url: 'https://arablit.org/2012/11/22/ibrahim-nasrallah-part-of-my-ambition-was-to-surprise-the-reader-who-knew-palestine/' },
    { title: 'ArabLit · A critic questions the novel’s patchwork form', url: 'https://arablit.org/2012/05/26/one-minute-review-ibrahim-nasrallahs-time-of-white-horses/' },
  ],
  stops: [
    {
      range: 'Book One · Opening',
      read: 'Start with the Preface. Read the first four short episodes of Wind, ending with The Seven Respected Ones. Pause before Honey for Sale!',
      watch: 'The people under the mulberry tree have a better view of the road than we do. See if you can work out what’s coming before they do. Listen, too. A lot depends on who hears what in these first few pages.',
      focus: 'Who can hear a request for help?',
      essay: `First there’s dust. Then something startlingly white comes into view. By the time we hear the mare cry out, we can see how much pain the bridle is causing her. Hajj Mahmud hears something quite specific in that cry. He says she’s asking for protection. In the space of a few words he’s given everyone under the mulberry tree a duty towards her.

Munira has a good ear, too. When Khaled starts smashing the china, his mother knows he wants to get married. It’s worth going back to the names in the Preface, the people whose memories Nasrallah recorded. An inventory of a Palestinian household could account for every one of those plates. It would still take someone like Munira to explain the noise.`,
      ask: 'What did you make of Mahmud’s certainty that he knew what the mare was asking for?',
      q: 'What links the mare’s cry to the breaking plates?',
      options: ['Each announces a public celebration.', 'Someone knows how to interpret each sound.', 'Khaled supplies both explanations.'],
      answer: 1,
      why: 'Mahmud hears an appeal for protection in the mare’s cry. Munira hears a wish to marry in the crash of plates.',
      people: [
        { id: 'mahmud', name: 'Hajj Mahmud', role: 'An elder of Hadiya who hears an appeal for help in a mare’s cry.' },
        { id: 'hamama', name: 'Hamama', role: 'The white mare who comes to a halt by the village guesthouse.' },
        { id: 'khaled', name: 'Khaled', role: 'He races to help Hamama. At home, he breaks plates to tell his family he wants to marry.' },
        { id: 'munira', name: 'Munira', role: 'Khaled’s mother, who understands the message in the breaking china.' },
      ],
      links: [
        { from: 'mahmud', to: 'hamama', label: 'offers protection to' },
        { from: 'mahmud', to: 'khaled', label: 'is father to' },
        { from: 'munira', to: 'khaled', label: 'is mother to' },
        { from: 'khaled', to: 'hamama', label: 'runs to help' },
      ],
      history: [{
        year: 1516, date: '1516–17', title: 'Palestine comes under Ottoman rule',
        text: 'Sultan Selim I’s armies defeated the Mamluks and brought Palestine into the Ottoman Empire. By the time Habbab faces the district official, Ottoman rule in Palestine goes back centuries.',
        source: 'Britannica', url: 'https://www.britannica.com/biography/Selim-I',
      }],
      words: [
        { term: 'Hajj', meaning: 'The pilgrimage to Mecca. As a title before a man’s name, it can honour someone who has made the pilgrimage.' },
        { term: 'Bridle', meaning: 'The headgear a rider uses to guide a horse. The reins attach to it.' },
      ],
    },
    {
      range: 'Book One · Opening to ⅓',
      read: 'Continue with Honey for Sale! Stop when you reach the heading On the Wings of the Wind, about a third of the way through Wind. Save that episode for next time.',
      recap: 'Hajj Mahmud called for the white mare’s protection. Khaled broke plates to declare his wish to marry. Seven monks explained why they had chosen Hadiya.',
      watch: 'Listen for the moment a joke gets a little too serious. It’s easy to make a bold comparison among friends. What happens when someone insists on checking it?',
      focus: 'Who could be lovelier than the moon?',
      essay: `Khaled’s delight in Amal spills out into the courtyard and becomes everybody’s business. The young men draw him into comparing his bride’s beauty with the moon and the sun. It’s a lovely compliment to pay your wife and a perilous boast to make in company. After all, the moon is available for everyone to inspect. Khaled’s happiness has to answer to a committee.

There’s more measuring to be done in Hadiya. The cross above the monastery rises higher than the minaret, a fact that troubles Shaykh Husni. Hajj Mahmud has a gift for getting people out of a tight spot with a question. Just how far is it from a human being to God? Suddenly it’s much harder to say who has the advantage.`,
      ask: 'At what point, if any, did the young men’s joke stop being funny?',
      q: 'How does Mahmud respond to the dispute about height?',
      options: ['He questions what height can tell anyone about closeness to God.', 'He asks the builders to measure both structures.', 'He appeals to the authority of the oldest building.'],
      answer: 0,
      why: 'The height of a building is easy to measure. Mahmud asks how anyone could measure a person’s closeness to God.',
      people: [
        { id: 'amal', name: 'Amal', role: 'Khaled’s bride and Abu Salim’s daughter. A very public compliment puts her beauty up for debate.' },
        { id: 'husni', name: 'Shaykh Husni', role: 'Hadiya’s imam, troubled by the height of the new monastery cross.' },
        { id: 'habbab', name: 'Habbab', role: 'The man who stood his ground against the district official and gained the power to collect taxes.' },
      ],
      links: [
        { from: 'khaled', to: 'amal', label: 'marries and praises' },
        { from: 'mahmud', to: 'husni', label: 'debates the cross with' },
        { from: 'husni', to: 'hamama', label: 'recites scripture over' },
        { from: 'mahmud', to: 'habbab', label: 'resists the influence of' },
      ],
      history: [{
        year: 1839, date: '1839', title: 'An Ottoman promise of protection',
        text: 'The Gülhane edict promised to protect the lives, property and honour of Ottoman subjects of all faiths. It also called for fairer taxation, a promise worth remembering when Habbab gains the right to collect taxes.',
        source: 'Britannica', url: 'https://www.britannica.com/event/Tanzimat',
      }],
      words: [
        { term: 'Minaret', meaning: 'A tower at a mosque, traditionally used for the call to prayer.' },
        { term: 'Tax farming', meaning: 'A government gives a contractor the right to collect taxes in return for an agreed payment. The contractor keeps the surplus.' },
      ],
    },
    {
      range: 'Book One · ⅓ to ⅔',
      read: 'Begin On the Wings of the Wind. Find the point two-thirds of the way from the start of Wind to the heading for Book Two. Finish the episode you’re in. Check that you’ve reached the scene with Adham and the saddle before opening the discussion.',
      recap: 'Khaled’s praise of Amal drew a challenge from the young men. The monastery changed Hadiya’s skyline. With Ottoman backing, Habbab won the right to collect taxes.',
      watch: 'Follow one horse for a few pages. When can you tell where the horse wants to go? See how long it takes the rider to catch on.',
      focus: 'What a loosened rein makes visible',
      essay: `Khaled loosens the reins and Hamama races off to greet the arrivals. The lovely thing about this little exchange is how quickly Khaled drops out of it. He can take credit for letting her go. The welcome is all Hamama’s.

People in Hadiya have such elaborate plans for horses. Think of the hopes al-Barmaki has for his stallion Shaddad, and then of the trouble it takes just to get a saddle onto Adham. A horse can carry somebody’s ambition quite a distance before its own preferences become inconvenient. In Adham’s case you need to know something about his feelings for Rayhana to make much sense of his behaviour. By now, that seems as natural as knowing who’s in love with whom in the village.`,
      ask: 'If you had to introduce one of these horses by a single gesture, which would you choose?',
      q: 'Which detail most clearly gives Hamama an intention of her own?',
      options: ['The brightness of her coat', 'The value people place on her breeding', 'Her eagerness to run out to greet others'],
      answer: 2,
      why: 'Khaled gives Hamama her head. She decides whom to run to.',
      people: [
        { id: 'shaddad', name: 'Shaddad', role: 'The stallion at the heart of al-Barmaki’s breeding plans.' },
        { id: 'rayhana', name: 'Rayhana', role: 'She brings Adham with her when she joins Habbab’s household. The two are deeply attached.' },
        { id: 'adham', name: 'Adham', role: 'The horse who resists the saddle and responds to Rayhana’s presence.' },
      ],
      links: [
        { from: 'shaddad', to: 'hamama', label: 'tries to mate with' },
        { from: 'habbab', to: 'hamama', label: 'considers taking' },
        { from: 'rayhana', to: 'habbab', label: 'is married to' },
        { from: 'rayhana', to: 'adham', label: 'brings along' },
      ],
      history: [{
        year: 1872, date: '1872–78', title: 'Surveyors map western Palestine',
        text: 'Between 1872 and 1878 surveyors charted western Palestine. The Palestine Exploration Fund still holds their plans and reports, a record of the country a rider might have known by heart.',
        source: 'Palestine Exploration Fund', url: 'https://www.pef.org.uk/collections/documents-maps/',
      }],
      words: [
        { term: 'Stallion', meaning: 'An adult male horse capable of breeding.' },
        { term: 'Reins', meaning: 'The straps a rider holds to guide a horse. Loosening them gives the horse more freedom to move its head.' },
      ],
    },
    {
      range: 'Book One · Final ⅓',
      read: 'Continue to the end of Wind. Close the book at the divider for Book Two, before its first episode.',
      recap: 'Khaled loosened Hamama’s reins and she ran to greet the new arrivals. Getting a saddle onto Adham proved a much harder business.',
      watch: 'Listen for a piece of news that seems to reach everyone at once. Can you trace how it got there? Sometimes the weather has a hand in it.',
      focus: 'Weather that carries a reputation',
      essay: `By the time we reach Habbab’s Winds, the title of this first Book has acquired an owner. A crowd once watched Habbab refuse to flinch under the district official’s sword. There are plenty of people watching him in the market, too. Here you can gauge the fear he inspires by the price a seller will accept for his goods. It takes very little money indeed.

A reputation can travel ahead of a man. Near the end of Wind, the weather itself carries news, and wherever the wind falls short there’s someone ready to pass it on. Then the sand gets into everything. It’s hard to say quite where the discomfort of grit against the skin shades into the dread of Habbab’s approach.`,
      ask: 'What might a seller tell you about Habbab in private that you’d miss watching from the crowd?',
      q: 'What makes the market a revealing setting for Habbab’s power?',
      options: ['The crowd gives every seller the same protection.', 'The price a seller accepts can betray fear.', 'The goods establish how wealthy each customer is.'],
      answer: 1,
      why: 'Sellers let Habbab take goods for a pittance. His reputation does much of the bargaining for him.',
      people: [
        { id: 'habbab', name: 'Habbab', role: 'The tax collector whom sellers fear enough to give him a bargain.' },
        { id: 'mahmud', name: 'Hajj Mahmud', role: 'The elder who offered Hamama protection now watches Habbab’s dealings in the market.' },
      ],
      links: [
        { from: 'habbab', to: 'khaled', label: 'locks eyes with' },
      ],
      history: [{
        year: 1908, date: '1908', title: 'Palestinian voices in the Ottoman parliament',
        text: 'Palestinian deputies sat in the Ottoman parliament of 1908. In the years before the First World War, Arabic newspapers carried news across Palestine well beyond the reach of market gossip.',
        source: 'Britannica', url: 'https://www.britannica.com/place/Palestine/The-Crusades#ref45066',
      }],
      words: [
        { term: 'Motif', meaning: 'A recurring detail that gathers meaning each time it returns, such as the wind.' },
        { term: 'Personification', meaning: 'Giving something nonhuman a human role or trait, as when the wind acts as a messenger.' },
      ],
    },
    {
      range: 'Book Two · First ¼',
      read: 'Begin Earth. Read up to the heading A Black Cloud, roughly a quarter of the way through Book Two. Pause before starting that episode.',
      recap: 'Sellers in Hadiya’s market let Habbab have goods for next to nothing. Wind ended with sand everywhere and news travelling as fast as the weather.',
      watch: 'There’s a sound you may recognise from early in Wind. See what you expect to happen when you hear it again, and how long that expectation lasts.',
      focus: 'A filly in the wedding party',
      essay: `We know what breaking plates mean by now. Munira taught us when Khaled was the one doing the smashing. By the time Naji gets his hands on the crockery, we might even feel a little smug about it. Then we learn how much of his enthusiasm has to do with a filly named Shahba. Nasrallah has taught us the custom just in time to catch us making an assumption.

Sumayya can still laugh about it. I wonder how funny Khadija would find the story. Khaled was eager to tell the world about his bride. At Naji’s, it’s worth keeping an eye on the interruptions. A few minutes away from a celebration can feel very different to the person who goes out and the person who stays behind.`,
      ask: 'Did your feelings about Hamama make you any more inclined to forgive Naji?',
      q: 'What do we learn by hearing the plates break a second time?',
      options: ['The same custom can hide quite different motives.', 'Both couples face exactly the same obstacle.', 'Everyone in the village understands Naji’s motives.'],
      answer: 0,
      why: 'Khaled was eager to tell the world about Amal. A good deal of Naji’s excitement over marrying Khadija has to do with Shahba.',
      people: [
        { id: 'khaled', name: 'Khaled', role: 'Now addressed as Hajj Khaled, he has a say in whose wedding comes first.' },
        { id: 'naji', name: 'Naji', role: 'Like Khaled before him, he announces that he wants to marry by smashing plates.' },
        { id: 'khadija', name: 'Khadija', role: 'Naji’s bride, who has competition for his attention.' },
        { id: 'shahba', name: 'Shahba', role: 'The filly who gives Naji an extra reason to visit his bride’s family.' },
        { id: 'sumayya', name: 'Sumayya', role: 'She belongs to Khaled’s household and still laughs when she remembers Naji breaking the plates.' },
      ],
      links: [
        { from: 'khaled', to: 'naji', label: 'approves the marriage of' },
        { from: 'naji', to: 'khadija', label: 'is husband to' },
        { from: 'naji', to: 'shahba', label: 'longs to acquire' },
        { from: 'khadija', to: 'shahba', label: 'leaves home riding' },
        { from: 'sumayya', to: 'naji', label: 'questions the priorities of' },
      ],
      history: [{
        year: 1917, date: '2 November 1917', title: 'The Balfour Declaration',
        text: 'Britain announced support for a Jewish national home in Palestine and pledged to safeguard the civil and religious rights of existing non-Jewish communities. That broad description of the people already living there would have encompassed much of the village life we’ve come to know in Hadiya.',
        source: 'Yale Law School · Avalon Project', url: 'https://avalon.law.yale.edu/20th_century/balfour.asp',
      }],
      words: [
        { term: 'Filly', meaning: 'A young female horse.' },
        { term: 'Betrothal', meaning: 'A formal promise to marry. The agreement can come long before the wedding celebration.' },
      ],
    },
    {
      range: 'Book Two · ¼ to ½',
      read: 'Start A Black Cloud. Read to the first episode break past the midpoint of Earth. If you haven’t reached the scene by the large oak yet, finish that episode too.',
      recap: 'Naji broke plates to announce he wanted to marry, just as Khaled had done. At the wedding, Khadija had to share his attention with Shahba.',
      watch: 'Look for a gesture so small you could almost miss it. How many people have to move in response?',
      focus: 'The distance between a signal and an order',
      essay: `Watch Peterson’s hand by the oak. All the British officer has to do is signal. His soldiers will take Hajj Khaled where he wants him. There’s something chilling about how little effort this costs Peterson, especially when you consider the work he’s asking other men to do.

There was another tree at the beginning of the novel. Under the mulberry, Hajj Mahmud also had the power to set people in motion. From a distance, the two scenes might look much alike. One man gives a lead and others gather round someone in distress. Khaled was the young man who ran to help the mare that day. Now he’s the one at the centre of the group.`,
      ask: 'What could you learn about Peterson just by watching his soldiers?',
      q: 'Which pair of details best supports a comparison of authority in the two scenes?',
      options: ['The ages of the two trees', 'The number of people in each crowd', 'Mahmud’s call for protection and Peterson’s signal to his soldiers'],
      answer: 2,
      why: 'People move at Mahmud’s word and at a signal from Peterson. The difference lies in what each man asks of them.',
      people: [
        { id: 'peterson', name: 'Edward Peterson', role: 'The British officer who signals to his soldiers to take Hajj Khaled to the oak.' },
      ],
      links: [
        { from: 'peterson', to: 'khaled', label: 'orders soldiers to move' },
      ],
      history: [{
        year: 1922, date: '1922', title: 'The League of Nations approves the Palestine Mandate',
        text: 'The Mandate gave Britain broad powers to make laws and administer Palestine. Article 17 spelled out how British troops could move through the country by road, rail and sea.',
        source: 'Yale Law School · Avalon Project', url: 'https://avalon.law.yale.edu/20th_century/palmanda.asp',
      }],
      words: [
        { term: 'Mandate', meaning: 'The arrangement under which Britain governed Palestine on terms set by the League of Nations.' },
        { term: 'Coercion', meaning: 'Making someone do something by using force or threatening to use it.' },
      ],
    },
    {
      range: 'Book Two · ½ to ¾',
      read: 'Read from your bookmark to the first episode break at or beyond the three-quarter point of Earth. Check that you’ve finished the episode with Qasem Aliyan before opening the discussion.',
      recap: 'Peterson confronted Hajj Khaled. At a signal from the British officer, soldiers took Khaled to the oak.',
      watch: 'Look for a moment that takes longer to read than it could possibly have taken to happen. Where does time begin to stretch?',
      focus: 'How long can a bullet take?',
      essay: `It takes very few words to say that Hajj Khaled steps in front of a bullet meant for Qasem Aliyan. There’s a tremendous temptation to end the sentence there. We know what Khaled has chosen to do, and for an instant we can believe that getting in the way will be enough.

But the bullet is still moving. Nasrallah makes us follow it through Khaled’s shoulder. In a story told afterwards, about one man’s courage on behalf of another, it would be easy to hurry over that part. Here we have time to feel how little say Khaled has in what happens once he’s taken that step. The shot is over in an instant. The hope that he might yet stop it lasts a little longer.`,
      ask: 'Where do you think Qasem Aliyan would begin his account of those few seconds?',
      q: 'What makes the shot seem to last so long?',
      options: ['Naming the two men in full', 'Following the path of the bullet in stages', 'Placing the episode in a long novel'],
      answer: 1,
      why: 'As we follow the bullet, there’s time at each stage to imagine what might happen next.',
      people: [
        { id: 'qasem', name: 'Qasem Aliyan', role: 'The man Hajj Khaled tries to shield from a bullet.' },
      ],
      links: [
        { from: 'khaled', to: 'qasem', label: 'tries to shield' },
      ],
      history: [{
        year: 1936, date: 'April 1936', title: 'A call for a general strike',
        text: 'A call for a general strike in Nablus spread to towns across Palestine in April 1936. The strike marked the beginning of the Arab Revolt.',
        source: 'Britannica', url: 'https://www.britannica.com/place/Palestine/The-Arab-Revolt',
      }],
      words: [
        { term: 'Trajectory', meaning: 'The path of a moving object, such as a bullet in flight.' },
        { term: 'Narrative pace', meaning: 'How fast a story seems to move. A writer can spend a whole paragraph on a fraction of a second.' },
      ],
    },
    {
      range: 'Book Two · Final ¼',
      read: 'Finish Earth. Stop at the Book Three divider before reading the next episode.',
      recap: 'Hajj Khaled stepped into the path of a bullet meant for Qasem Aliyan. It passed through Khaled’s shoulder.',
      watch: 'Before you pick up Earth again, picture the opening of Wind. If a familiar image comes back, notice who’s watching this time.',
      focus: 'The second time you look down the road',
      essay: `Hamama has a long way to run. Sumayya knows almost at once. Even at a distance she can tell which mare is galloping towards her and see that she has no rider. Sumayya stands still. For a few moments the only movement that matters is the horse coming closer.

At the opening of Wind, the men under the mulberry needed time to make out what was coming down the road. We waited with them for the dust to clear. Here there’s so little left to find out, and we still have to wait. In the time it takes Hamama to cover that ground, it’s possible to remember a great deal about the young man who once ran to meet her.`,
      ask: 'Which earlier glimpse of Khaled and Hamama came back to you here?',
      q: 'What can a reader bring to the sight of Hamama on the road this time?',
      options: ['Memories of what Hamama has meant to Khaled', 'A precise date for her first appearance', 'An estimate of the distance to the village'],
      answer: 0,
      why: 'We’ve seen Khaled with Hamama often enough to feel his absence when she appears alone.',
      people: [
        { id: 'sumayya', name: 'Sumayya', role: 'She knows Hamama even at a distance and sees the mare is coming back alone.' },
        { id: 'hamama', name: 'Hamama', role: 'The white mare whose arrival once drew a crowd now gallops back without a rider.' },
      ],
      links: [
        { from: 'sumayya', to: 'hamama', label: 'spots the returning mare' },
      ],
      history: [{
        year: 1937, date: 'July 1937', title: 'The Peel Commission proposes partition',
        text: 'A British commission investigating unrest recommended dividing Palestine into an Arab state and a Jewish state. The proposal would have drawn new borders through country that villagers knew field by field.',
        source: 'Britannica', url: 'https://www.britannica.com/event/Peel-Commission',
      }],
      words: [
        { term: 'Partition', meaning: 'The division of a territory into separate political units.' },
        { term: 'Visual echo', meaning: 'An image that recalls an earlier one and invites us to notice what has changed.' },
      ],
    },
    {
      range: 'Book Three · First ½',
      read: 'Open Humankind at The Manuli Era. Read to the next episode heading after the midpoint of Book Three. Estimate the midpoint using the end of the story, excluding any notes.',
      recap: 'Khaled and Peterson had come into brutal conflict. Near the end of Earth, Sumayya saw Hamama galloping back without a rider.',
      watch: 'Listen to the people who speak for Hadiya. How much say does knowing a place well give you over what happens to it?',
      focus: 'How long does a guest remain a guest?',
      essay: `Three days is a long time to make someone welcome when you’re wary of him. When Father Manuli arrives, the villagers have to reckon with what Hajj Khaled would have done for a guest. It’s a curious power to have in your absence. Even people with excellent reasons to hesitate over a welcome can feel bound to offer one on your account.

Back in Wind, the seven monks told Hajj Mahmud what drew them to Hadiya. They could see out across the plain. They also had connections that might offer the village some protection. It was easy then to share their pleasure in the view. With the land itself in dispute, it matters a great deal who gets to call whom a guest.`,
      ask: 'How much weight would you give the monks’ early promises in deciding how to welcome Manuli?',
      q: 'How does Khaled have a say in Manuli’s welcome?',
      options: ['The villagers read out a written agreement he made.', 'He marked out the monastery’s exact boundaries.', 'The villagers ask what he would have done for a guest.'],
      answer: 2,
      why: 'Khaled’s way of treating guests still carries weight with people deciding what they owe Manuli.',
      people: [
        { id: 'manuli', name: 'Father Manuli', role: 'His arrival at the monastery leaves the villagers debating just what they owe a guest.' },
        { id: 'khaled', name: 'Khaled', role: 'The villagers remember how Hajj Khaled treated guests as they debate how to welcome Father Manuli.' },
      ],
      links: [
        { from: 'khaled', to: 'manuli', label: 'sets a precedent for hosting' },
      ],
      history: [{
        year: 1939, date: '1939', title: 'British policy on land transfers',
        text: 'Britain’s White Paper on Palestine proposed giving the high commissioner power to limit or ban transfers of land. Decisions made far from a village could determine who was allowed to buy or sell its fields.',
        source: 'Yale Law School · Avalon Project', url: 'https://avalon.law.yale.edu/20th_century/brwh1939.asp',
      }],
      words: [
        { term: 'Precedent', meaning: 'An earlier decision or custom that guides what people do in a similar situation.' },
        { term: 'Land tenure', meaning: 'The rules and customs that determine who may hold, use or pass on land.' },
      ],
    },
    {
      range: 'Book Three · Final ½',
      read: 'Finish Humankind and the novel. Then return to the short dedication and the Preface before you open the discussion.',
      recap: 'Father Manuli’s arrival reopened questions about hospitality, the monastery and claims to Hadiya’s land. The villagers drew on Khaled’s memory as they argued over how to respond.',
      watch: 'How much of Hadiya could you draw from memory by now? As you read the last pages, keep an eye out for one small detail you’d want to add to your map.',
      focus: 'Who can testify that a village was there?',
      essay: `People from neighbouring villages testify that Hadiya was there. By now you could almost give directions. You know where to find shade outside the guesthouse, which building changed the skyline and how quickly word travels from the market. After all this time in Hadiya, it’s hard to take in that anyone should have to prove the village existed.

Read the names in the Preface again in the light of the Nakba, the mass displacement of Palestinians in 1948. Nasrallah recorded the memories of people from several villages. In Hadiya he gave those memories streets and weather to share. The Preface lets us make the journey in the other direction, back from one place we’ve come to know so well to the many places people remembered as home.`,
      ask: 'What detail of daily life in Hadiya would you most want to pass on to another reader?',
      q: 'What does the Preface help us understand about Hadiya?',
      options: ['Every episode records the testimony of a single eyewitness.', 'Memories from several villages helped shape one fictional place.', 'The book takes its chapter order from an official village register.'],
      answer: 1,
      why: 'Nasrallah drew on accounts from several Palestinian villages to imagine the life of Hadiya.',
      people: [
        { id: 'husni', name: 'Shaykh Husni', role: 'The imam who once worried about the height of the cross now urges villagers to stay inside their gates.' },
      ],
      links: [],
      history: [{
        year: 1948, date: '1948', title: 'The Nakba',
        text: 'During the war surrounding the creation of Israel, hundreds of thousands of Palestinians fled their homes or were expelled. Among the people Nasrallah interviewed were villagers who had lived through that displacement.',
        source: 'Britannica', url: 'https://www.britannica.com/place/Palestine/Palestine-and-the-Palestinians-1948-67',
      }],
      words: [
        { term: 'Nakba', meaning: 'Arabic for catastrophe. Palestinians use the term for the mass displacement and loss of homes and land around 1948.' },
        { term: 'Oral history', meaning: 'The practice of recording people’s own recollections of the past, often in interviews.' },
      ],
    },
  ],
};
