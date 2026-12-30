// Places. Positions: OpenStreetMap. Hours, notes and distances: Dream Vision Guest House guide.
// at = place name used in routes.js; view = which 3D landmark to show; w = how much the planner wants it; stay = minutes
const HOME_LL = [20.7163,70.9841], HOME_Q = 'PX8M+GJ Diu';
const PLACES = {
  'khukri-museum':{title:'INS Khukri Museum', ll:[20.7192,70.9897], q:'INS Khukri Museum Diu', note:'Naval war memorial and museum on the waterfront.', hours:[[8,13],[14,19]], stay:30, w:5, art:'anchor'},
  stpaul:{title:'St. Paul’s Church', ll:[20.7148,70.9907], q:"St. Paul's Church Diu", note:'Portuguese church. Diu Museum, inside St. Thomas Church, is two minutes away.', hours:[[9,18]], stay:40, w:7, art:'church'},
  fort:{title:'Diu Fort', ll:[20.7136,70.9963], q:'Diu Fort', note:'Walk the walls the Portuguese held for 426 years, with sea on three sides.', hours:[[8,17]], stay:60, w:11, art:'fort'},
  naida:{title:'Naida Caves', ll:[20.7110,70.9808], q:'Naida Caves Diu', note:'Light falls through gaps in the rock. Zampa Gate is a short ride from here.', hours:[[9,17]], stay:45, w:8, art:'cave'},
  gangeshwar:{title:'Gangeshwar Temple', ll:[20.7075,70.9667], q:'Gangeshwar Mahadev Temple Diu', note:'Five Shivalingas among the rocks, washed by the sea. Parsi Bangli nearby is outside viewing only.', tip:'Check the tide', light:0, stay:40, w:7, art:'temple'},
  nagoa:{title:'Nagoa Beach', ll:[20.7067,70.9192], q:'Nagoa Beach Diu', note:'Hoka palms, soft sand and water sports, if the weather allows.', tip:'Water sports until 6 PM', light:0, stay:75, w:14, art:'palm'},
  sunset:{title:'Sunset at INS Khukri Point', ll:[20.7030,70.9768], q:'INS Khukri Memorial Sunset Point Diu', note:'Watch the sun drop into the sea. Chakratirth’s rocky shore is right beside it.', stay:45, w:16, art:'sun'},
  jallandhar:{title:'Jallandhar Beach', ll:[20.7101,70.9874], q:'Jallandhar Beach Diu', note:'A peaceful beach at the edge of town.', light:.75, stay:20, w:4, art:'wave'},
  heritage:{title:'Heritage Walk', ll:[20.7186,70.9811], q:'Diu Bus Stand', note:'Start at the bus stand. Walk the Portuguese lanes and the old city wall.', tip:'Good after dark', stay:45, w:5, art:'gate'},
  fudam:{title:'Fudam Bird Sanctuary', ll:[20.7256,70.9557], q:'Fudam Bird Sanctuary Diu', note:'Wetland for local and migratory birds.', light:0, stay:30, w:3, art:'bird'},
  vanakbara:{title:'Vanakbara fishing village', ll:[20.7166,70.8768], q:'Vanakbara Fish Market Diu', note:'A working fishing village, at its best in the first hour of the morning.', tip:'Best 6 to 7 AM', stay:60, w:9, art:'boat'},
  gomtimata:{title:'Gomtimata Beach', dawn:'Sunrise at Gomtimata', ll:[20.7084,70.8846], q:'Gomtimata Beach Diu', note:'White sand and very few people.', light:0, stay:30, w:5, art:'shell'},
  ghoghla:{title:'Ghoghla Beach', ll:[20.7376,71.0048], q:'Ghoghla Beach Diu', note:'Blue Flag beach across the bridge. Good for a swim.', tip:'Water sports from 8 AM', light:0, stay:35, w:5, art:'fish'},
};
// Food picks are public listings, not from the guest house.
const MEALS = {
  lunch:{title:'Lunch at O’Coqueiro', at:'lunch', ll:[20.71587,70.98877], q:"O'Coqueiro Restaurant Diu", note:'Portuguese plates and seafood in the old quarter.', hours:[[8,21]], listed:true, stay:60, w:15, art:'plate'},
  dinner:{title:'Dinner at Apana', at:'dinner', ll:[20.71868,70.98849], q:'Apana Foodland Diu', note:'By the waterfront. Reviews are mixed, and The Cats Eye is the better rated backup.', tip:'Check it is open', listed:true, stay:75, w:15, art:'plate'},
  lunchTown:{title:'Lunch in town', at:'breakfast', ll:[20.71534,70.98425], q:'restaurants near Dream Vision Guest House Diu', note:'Try somewhere new. Food places are listed in Kit.', tip:'Check it is open', listed:true, stay:60, w:15, art:'plate'},
  dinnerTown:{title:'Dinner in town', at:'breakfast', ll:[20.71534,70.98425], q:'restaurants near Dream Vision Guest House Diu', note:'Try somewhere new. Food places are listed in Kit.', tip:'Check it is open', listed:true, stay:75, w:15, art:'plate'},
  breakfast:{title:'Breakfast in town', at:'breakfast', ll:[20.71534,70.98425], q:'breakfast near Dream Vision Guest House Diu', note:'Eat near the guest house. Hungry sooner? Jalaram is in Vanakbara.', tip:'Checking out today? Rooms close at 10 AM', listed:true, stay:45, w:13, art:'cup'},
};
const BASE = {
  start:{scooty:{title:'Pick up your scooty', note:'Call Javed or Shailesh. Carry your licence, take helmets and fill up first.'},
         auto:{title:'Call an auto', note:'Call a driver or ask the front desk. Agree the fare before you go.'}, stay:15, art:'key'},
  night:{title:'Back for the night', art:'moon'}, end:{title:'Back at the guest house', art:'home'},
};
// ll:null = listed by a directory but exact spot unknown, so list only, no pin.
const SPOTS = [
  {k:'food', name:'O’Coqueiro', ll:[20.71587,70.98877], note:'Portuguese, seafood.', q:"O'Coqueiro Restaurant Diu"},
  {k:'food', name:'Apana Foodland', ll:[20.71868,70.98849], note:'Waterfront. Mixed reviews.'},
  {k:'food', name:'Aarti Pizza', ll:[20.7156,70.98642], note:'Pizza. Old listing, check it is open.'},
  {k:'food', name:'Annapurna', ll:[20.71534,70.98425], note:'Nearest to the guest house. Old listing.'},
  {k:'food', name:'Reshma', ll:[20.71407,70.99172], note:'Indian, near the fort. Old listing.'},
  {k:'food', name:'Jalaram', ll:[20.71662,70.87733], note:'In Vanakbara.', q:'Jalaram Restaurant Vanakbara Diu'},
  {k:'food', name:'The Cats Eye', ll:null, note:'Indian, seafood. Well rated. Not on our map.', q:'Cats Eye Restaurant Diu'},
  {k:'cash', name:'State Bank of India', ll:[20.71829,70.98539], note:'Bunder Road. SBI ATM listed on this road.', q:'SBI ATM Bunder Road Diu'},
  {k:'cash', name:'Bank of Baroda', ll:[20.71661,70.98541], note:'Mapped with an ATM. Nearest to the guest house.', q:'Bank of Baroda ATM Diu'},
  {k:'cash', name:'ICICI Bank', ll:[20.71883,70.98575], note:'Branch. ATM not confirmed.', q:'ICICI Bank ATM Diu'},
  {k:'cash', name:'HDFC ATM', ll:null, note:'Listed near Sports Complex. Not on our map.', q:'HDFC Bank ATM Diu'},
  {k:'cash', name:'Bank of Baroda, Vanakbara', ll:null, note:'In Vanakbara. Not on our map.', q:'Bank of Baroda ATM Vanakbara Diu'},
  {k:'fuel', name:'Reliance', ll:[20.71419,70.96722], note:'Nearest pump, west of town.', q:'Reliance petrol pump Diu'},
  {k:'fuel', name:'Indian Oil', ll:[20.71451,70.94976], note:'On the road to Nagoa.', q:'Indian Oil petrol pump Malala Diu'},
  {k:'fuel', name:'Bharat Petroleum', ll:[20.71453,70.95124], note:'On the road to Nagoa.', q:'Bharat Petroleum Malala Diu'},
];
const PACK = {all:['Photo ID','Cash for small stalls','Power bank','Sunscreen, sunglasses, cap','Swimwear and dry clothes','Small towel (extra ones are charged)','Water bottle, refill at the guest house','Wi-Fi password from the desk','Tide time for Gangeshwar'],
  scooty:['Driving licence','Helmets from the rental'], auto:['Cash for autos'], dawn:['Light jacket for the early ride','Alarm for the morning']};
const CONTACTS = {
  desk:[['Front desk, day and night','+91 99094 36079']],
  scooty:[['Javed','+91 98247 86271'],['Shailesh Parmar','+91 83471 51515'],['Yakubbhai, bicycles','+91 98259 83959']],
  auto:[['Sidikbhai, auto','+91 97231 99566'],['Indian Tours & Travels','+91 98985 69062'],['Indian Tours, second line','+91 99983 60739'],['All About Diu, tours','+91 70432 72830']],
};
if (typeof module !== 'undefined') module.exports = {PLACES, MEALS, BASE, HOME_LL, HOME_Q};
