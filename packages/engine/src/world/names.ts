/** Placeholder names. The clubs and people are invented; the brothers can rename all of them. */
export interface NamePool { weight: number; first: string[]; last: string[] }
const w = (s: string) => s.split(' ');
export const NAMES: Record<string, NamePool> = {
  ENG: { weight: 46, first: w('Jack Harry Oliver George Charlie Alfie Thomas Joe Sam Ben Luke Callum Ryan Lewis Nathan Connor Kyle Jake Max Tyler Jordan Reece Marcus Aaron Declan Mason Toby Elliot Dominic Curtis Leon Theo Finley Owen Isaac'), last: w('Barlow Hartley Whitmore Ashdown Pickering Holroyd Thackray Marsden Fenwick Colley Ridley Burgess Tranter Hallam Greaves Lockwood Stanton Bramley Copeland Dawson Eastwood Farrow Gaskell Haworth Kershaw Langley Mercer Nuttall Ogden Pemberton Rawson Sutcliffe Tindall Underhill Varley Winstanley Yardley Blackburn Cartwright Denham Ellison Fairclough Goddard Hibbert Jessop Kenyon Lister Moxon Norris Openshaw') },
  SCO: { weight: 6, first: w('Fraser Callum Ewan Rory Craig Stuart Lewis Kieran Blair Finlay Gregor Struan Angus Murray'), last: w('Mackay Drummond Buchan Kinnaird Laidlaw Moncur Rennie Strachan Tulloch Urquhart Baird Cairns Dunbar Gillespie Lockhart') },
  WAL: { weight: 4, first: w('Rhys Dylan Owain Gethin Ieuan Morgan Tomos Aled Emyr Carwyn'), last: w('Probert Bevan Gethin Llewellyn Parry Prosser Vaughan Maddocks Tudor Yorath') },
  IRL: { weight: 6, first: w('Conor Cian Oisin Darragh Eoin Padraig Ronan Killian Shane Cormac Fionn Donal'), last: w('Brennan Cullinane Devane Fogarty Hanrahan Kinsella Lenihan Mulcahy Nolan Quirke Tierney Scanlon') },
  FRA: { weight: 6, first: w('Lucas Hugo Mathis Theo Antoine Jules Yanis Bastien Remi Florian Kevin Moussa'), last: w('Garnier Lemoine Chevalier Rousselet Marchand Delacourt Fontaine Barbier Perrin Vasseur Diarra Coulibaly') },
  ESP: { weight: 5, first: w('Pablo Alvaro Diego Iker Javier Marcos Ruben Sergio Adrian Unai Hector Mateo'), last: w('Aranda Belmonte Cordero Escudero Galindo Lozano Montero Navarro Olmedo Quintana Robledo Salcedo') },
  POR: { weight: 4, first: w('Tiago Diogo Goncalo Rui Nuno Andre Rafael Duarte Afonso Miguel'), last: w('Almeida Barreto Cardoso Esteves Figueira Guedes Leitao Matias Nogueira Salgado') },
  NED: { weight: 4, first: w('Daan Sem Bram Thijs Jesse Ruben Niels Stijn Joris Koen'), last: w('Brouwer Dekker Hendriks Koster Maas Post Schouten Verhoeven Willems Zijlstra') },
  GER: { weight: 4, first: w('Lukas Jonas Felix Niklas Leon Moritz Tim Fabian Jannik Kai'), last: w('Albrecht Brandt Dietrich Engel Hartmann Kessler Lindner Reuter Seidel Vogt') },
  NGA: { weight: 5, first: w('Tunde Chidi Emeka Femi Ikenna Kelechi Obinna Segun Uche Wale'), last: w('Okoro Adeyemi Balogun Chukwu Eze Ibekwe Lawal Nwosu Obi Onuoha Sanni') },
  GHA: { weight: 3, first: w('Kwame Kofi Yaw Kojo Ebo Nana Kwesi Fiifi'), last: w('Agyeman Boakye Danso Frimpong Mensah Osei Owusu Tetteh Asare') },
  BRA: { weight: 4, first: w('Caio Thiago Vinicius Gustavo Matheus Renan Igor Bruno Danilo Luan'), last: w('Araujo Batista Camargo Duarte Farias Moreira Peixoto Queiroz Teixeira Xavier') },
  ARG: { weight: 3, first: w('Facundo Nicolas Joaquin Agustin Lautaro Ramiro Ezequiel Tomas'), last: w('Aguirre Benitez Cabrera Ferreyra Ledesma Olivera Peralta Sosa Villalba') },
};
export interface ClubIdentity { name: string; short: string; colours: [string, string]; ground: string }
const club = (name: string, short: string, a: string, b: string, ground: string): ClubIdentity => ({ name, short, colours: [a, b], ground });
export const CLUBS: ClubIdentity[] = [
  club('Ashmere Rovers', 'ASH', '#b3202c', '#ffffff', 'Westgate Road'), club('Coldwater City', 'COL', '#1f5fa8', '#ffffff', 'Harbour Road'), club('Highmoor Athletic', 'HIG', '#146b3a', '#f2c230', 'Moor Lane'), club('Westgate Town', 'WES', '#f08a1d', '#1a1a1a', 'Tollgate Park'),
  club('Brackenford United', 'BRA', '#7a1f3d', '#a7d3ee', 'Fernbank'), club('Saltmarsh Albion', 'SAL', '#ffffff', '#12264f', 'The Causeway'), club('Thornbury Vale', 'THO', '#5b2a86', '#ffffff', 'Hawthorn Park'), club('Kingsholt', 'KIN', '#0f2f6b', '#d8b24a', 'Crown Meadow'),
  club('Millbridge Wanderers', 'MIL', '#f2c230', '#1a1a1a', 'Weir Lane'), club('Dunmore County', 'DUN', '#1a1a1a', '#ffffff', 'Castle Field'), club('Redcliffe Park', 'RED', '#d4232b', '#1a1a1a', 'Cliff End'), club('Lynton Orient', 'LYN', '#c8102e', '#f5e6c8', 'Eastgate'),
  club('Harrowgate Forest', 'HAR', '#1e7a46', '#ffffff', 'Oakwood'), club('Wexcombe', 'WEX', '#87c5ea', '#ffffff', 'Combe Road'), club('Stonebeck Rangers', 'STO', '#24408e', '#c8102e', 'Quarry Road'), club('Fallowfield Borough', 'FAL', '#8c5a2b', '#f2c230', 'Barley Street'),
  club('Northwick Dynamo', 'NOR', '#0b7a75', '#ffffff', 'Foundry Lane'), club('Eastleigh Harbour', 'EAS', '#17324d', '#f08a1d', 'Dock Road'), club('Pennard Town', 'PEN', '#6b0f1a', '#f2c230', 'Hillside'), club('Greywater Athletic', 'GRE', '#6d7b8a', '#c8102e', 'Reservoir Road'),
  club('Oakhampton', 'OAK', '#2d6a2f', '#ffffff', 'Acorn Park'), club('Silverdale United', 'SIL', '#a9b4c2', '#12264f', 'Dale Road'), club('Marlow Bridge', 'MAR', '#c8102e', '#ffffff', 'Bridge Meadow'), club('Tidewell City', 'TID', '#0077b6', '#f2c230', 'Lighthouse Lane'),
  club('Carrow Heath', 'CAR', '#4a7c2c', '#f2c230', 'Heath Road'), club('Blackrock Celtic', 'BLA', '#0d5c36', '#1a1a1a', 'Slate Lane'), club('Ferndown Rovers', 'FER', '#24408e', '#ffffff', 'Bracken Park'), club('Ironbridge Works', 'IRO', '#5a1a1a', '#a7d3ee', 'Furnace Road'),
  club('Whitcombe Villa', 'WHI', '#ffffff', '#c8102e', 'Villa Gardens'), club('Penhallow', 'PNH', '#1a1a1a', '#f2c230', 'Tin Lane'), club('Larkfield Town', 'LAR', '#f2c230', '#24408e', 'Meadow View'), club('Severn Quay', 'SEV', '#5b2a86', '#f2c230', 'Quayside'),
  club('Hollins Green', 'HOL', '#1e7a46', '#1a1a1a', 'Mill Green'), club('Ravensworth', 'RAV', '#1a1a1a', '#5b2a86', 'Tower Road'), club('Colne Bank', 'CLN', '#c8102e', '#24408e', 'Bank Street'), club('Amberley Wanderers', 'AMB', '#e0932f', '#ffffff', 'Station Road'),
  club('Drayford Athletic', 'DRA', '#0f2f6b', '#87c5ea', 'Ford Lane'), club('Upton Moor', 'UPT', '#7a1f3d', '#ffffff', 'Moorside'), club('Skelby Town', 'SKE', '#0b7a75', '#1a1a1a', 'Fisher Row'), club('Beacon Hill', 'BEA', '#d4232b', '#f2c230', 'Beacon Road'),
];
