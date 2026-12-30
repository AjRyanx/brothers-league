/** Placeholder names. The clubs and people are invented; the brothers can rename all of them. */
export interface NamePool { weight: number; first: string[]; last: string[] }
const w = (s: string) => s.split(' ');
export const NAMES: Record<string, NamePool> = {
  ENG: {
    weight: 46,
    first: w('Jack Harry Oliver George Charlie Alfie Thomas Joe Sam Ben Luke Callum Ryan Lewis Nathan Connor Kyle Jake Max Tyler Jordan Reece Marcus Aaron Declan Mason Toby Elliot Dominic Curtis Leon Theo Finley Owen Isaac Archie Noah Freddie Leo Oscar Arthur Henry William Edward James Daniel Matthew Adam Liam Jamie Kieran Dylan Harvey Bradley Corey Morgan Harrison'),
    last: w('Barlow Hartley Whitmore Ashdown Pickering Holroyd Thackray Marsden Fenwick Colley Ridley Burgess Tranter Hallam Greaves Lockwood Stanton Bramley Copeland Dawson Eastwood Farrow Gaskell Haworth Kershaw Langley Mercer Nuttall Ogden Pemberton Rawson Sutcliffe Tindall Underhill Varley Winstanley Yardley Blackburn Cartwright Denham Ellison Fairclough Goddard Hibbert Jessop Kenyon Lister Moxon Norris Openshaw Aldridge Bentley Bradshaw Calvert Dickinson Hargreaves Knowles Middleton Platt Radcliffe Redfern Schofield Tattersall Whittaker'),
  },
  SCO: {
    weight: 6,
    first: w('Fraser Callum Ewan Rory Craig Stuart Lewis Kieran Blair Finlay Gregor Struan Angus Murray Hamish Alistair Ross Gavin Scott Graeme Cameron Lachlan Neil Fergus Duncan'),
    last: w('Mackay Drummond Buchan Kinnaird Laidlaw Moncur Rennie Strachan Tulloch Urquhart Baird Cairns Dunbar Gillespie Lockhart Brodie Carmichael Dalziel Forsyth Galloway Hendry Lamont McAllister McGregor Ogilvie Robertson Sinclair'),
  },
  WAL: {
    weight: 4,
    first: w('Rhys Dylan Owain Gethin Ieuan Morgan Tomos Aled Emyr Carwyn Gareth Dewi Bryn Elis Gruffudd Huw Iolo Llyr Rhodri Sion'),
    last: w('Probert Bevan Gethin Llewellyn Parry Prosser Vaughan Maddocks Tudor Yorath Bowen Cadwaladr Davies Evans Griffiths Howell Jenkins Meredith Pritchard Rees'),
  },
  IRL: {
    weight: 6,
    first: w('Conor Cian Oisin Darragh Eoin Padraig Ronan Killian Shane Cormac Fionn Donal Aidan Brendan Cathal Ciaran Declan Diarmuid Fergal Lorcan Niall Oran Ruairi Tadhg'),
    last: w('Brennan Cullinane Devane Fogarty Hanrahan Kinsella Lenihan Mulcahy Nolan Quirke Tierney Scanlon Byrne Callaghan Connolly Daly Donohue Farrell Flanagan Gallagher Kavanagh McCarthy Murphy Kelly Sullivan Walsh'),
  },
  FRA: {
    weight: 6,
    first: w('Lucas Hugo Mathis Theo Antoine Jules Yanis Bastien Remi Florian Kevin Moussa Adrien Alexandre Clement Enzo Gabriel Julien Maxime Nathan Nicolas Romain Sebastien Valentin'),
    last: w('Garnier Lemoine Chevalier Rousselet Marchand Delacourt Fontaine Barbier Perrin Vasseur Diarra Coulibaly Arnaud Bertrand Carpentier Delacroix Dupuis Fournier Gauthier Lefebvre Mercier Moreau Roussel Tessier Vidal'),
  },
  ESP: {
    weight: 5,
    first: w('Pablo Alvaro Diego Iker Javier Marcos Ruben Sergio Adrian Unai Hector Mateo Alejandro Carlos Daniel David Eduardo Enrique Ferran Gonzalo Hugo Ivan Lucas Mario Mikel Oscar Raul'),
    last: w('Aranda Belmonte Cordero Escudero Galindo Lozano Montero Navarro Olmedo Quintana Robledo Salcedo Aguilar Blanco Cabrera Delgado Espinosa Fuentes Herrera Iglesias Jimenez Marquez Molina Morales Ortega Serrano Vega'),
  },
  POR: {
    weight: 4,
    first: w('Tiago Diogo Goncalo Rui Nuno Andre Rafael Duarte Afonso Miguel Bernardo Bruno Filipe Francisco Joao Henrique Hugo Pedro Rodrigo Simao Tomas Vasco'),
    last: w('Almeida Barreto Cardoso Esteves Figueira Guedes Leitao Matias Nogueira Salgado Azevedo Baptista Carvalho Correia Ferreira Lopes Machado Marques Monteiro Oliveira Pereira Pinto Ribeiro Teixeira'),
  },
  NED: {
    weight: 4,
    first: w('Daan Sem Bram Thijs Jesse Ruben Niels Stijn Joris Koen Bas Gijs Joost Lars Luuk Maarten Max Mees Sander Sven Teun Thomas Tim Wouter'),
    last: w('Brouwer Dekker Hendriks Koster Maas Post Schouten Verhoeven Willems Zijlstra Bakker Bosman Dijkman Groen Huisman Jansen Kok Kuipers Meijer Mulder Peeters Smit Visser Vos'),
  },
  GER: {
    weight: 4,
    first: w('Lukas Jonas Felix Niklas Leon Moritz Tim Fabian Jannik Kai Bastian David Dennis Dominik Florian Jan Julian Kevin Marcel Maximilian Nico Patrick Philipp Sebastian Tobias'),
    last: w('Albrecht Brandt Dietrich Engel Hartmann Kessler Lindner Reuter Seidel Vogt Baumann Becker Berger Fischer Hoffmann Keller Koch Krause Kruger Lehmann Meier Richter Schaefer Schroeder Schulz Weber'),
  },
  NGA: {
    weight: 5,
    first: w('Tunde Chidi Emeka Femi Ikenna Kelechi Obinna Segun Uche Wale Ayo Babatunde Chinedu Damilola Efe Gbenga Kolawole Nnamdi Olumide Rotimi Sodiq Taiwo Yemi'),
    last: w('Okoro Adeyemi Balogun Chukwu Eze Ibekwe Lawal Nwosu Obi Onuoha Sanni Adebayo Adeleke Ajayi Akintola Amadi Bello Danjuma Ibrahim Musa Okafor Okonkwo Olatunji Suleiman'),
  },
  GHA: {
    weight: 3,
    first: w('Kwame Kofi Yaw Kojo Ebo Nana Kwesi Fiifi Ato Baffour Bright Emmanuel Evans Frank Godwin Isaac Richmond Samuel'),
    last: w('Agyeman Boakye Danso Frimpong Mensah Osei Owusu Tetteh Asare Acquah Addo Boateng Darko Gyamfi Kumi Opoku Quaye Sackey'),
  },
  BRA: {
    weight: 4,
    first: w('Caio Thiago Vinicius Gustavo Matheus Renan Igor Bruno Danilo Luan Andre Bernardo Douglas Eduardo Felipe Gabriel Henrique Joao Lucas Marcelo Murilo Pedro Rafael Rodrigo'),
    last: w('Araujo Batista Camargo Duarte Farias Moreira Peixoto Queiroz Teixeira Xavier Almeida Barbosa Cardoso Cavalcanti Costa Fernandes Ferreira Gomes Lima Machado Martins Mendes Oliveira Ribeiro Rocha Santos'),
  },
  ARG: {
    weight: 3,
    first: w('Facundo Nicolas Joaquin Agustin Lautaro Ramiro Ezequiel Tomas Alejo Bruno Emiliano Franco Federico Gonzalo Ignacio Julian Leandro Lucas Mariano Martin Mateo Nahuel Rodrigo Santiago'),
    last: w('Aguirre Benitez Cabrera Ferreyra Ledesma Olivera Peralta Sosa Villalba Acosta Alvarez Bustos Castro Diaz Dominguez Fernandez Gimenez Gomez Herrera Martinez Medina Pereyra Ramirez Romero'),
  },
  /** weight 0: nobody at home draws it, so older leagues keep all their names. A Giant's men come from here. Always the last one. */
  ITA: {
    weight: 0,
    first: w('Alessandro Andrea Antonio Claudio Daniele Davide Dario Edoardo Emanuele Enrico Fabio Federico Filippo Francesco Gabriele Giacomo Gianluca Giorgio Leonardo Lorenzo Luca Marco Matteo Nicolo Paolo Pietro Riccardo Salvatore Simone Stefano Tommaso'),
    last: w('Amato Barbieri Bellini Benedetti Bianchi Caruso Colombo Conti Coppola Esposito Ferrara Ferri Fontana Galli Gentile Giordano Grassi Greco Leone Lombardi Longo Mancini Marchetti Marini Martinelli Moretti Orlando Palumbo Parisi Pellegrini Rinaldi Rizzo Sartori Serra Testa Valentini Vitale'),
  },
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
