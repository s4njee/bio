# Where the numbers come from, and what is simplified

## How they move

- Each step is 0.5 ns. In it, every molecule moves and turns by chance, as far as Stokes and Einstein say for a ball of its size in water at 37 °C (`src/sim/water.ts`).
- Where two overlap after a step, they are moved apart by twice the overlap, after [Heyes and Melrose 1993](https://doi.org/10.1016/0377-0257(93)80001-R).
- For bumping, each molecule is a ball with its true volume. It is drawn with its real shape, so long molecules can touch in the picture.
- Shorter steps make the speeds in a full crowd about 5 % lower. The errors that the app shows only cover chance.
- At the normal speed, 30 ns pass in a second. That is 33 million times slower than in life.

## What is left out

- Molecules don’t stick to each other, and don’t drag water along. In cells both slow them further. [McGuffee and Elcock 2010](https://doi.org/10.1371/journal.pcbi.1000694) found that bumping alone leaves a protein 3 to 6 times faster than what is measured in a living bacterium.
- Water, salt and small molecules are not drawn.
- A few common proteins stand in for thousands of rarer ones. Their cards say so.
- Brownian motion uses a nanosecond clock. The scene animations run on a separate viewing clock. They show the order and direction of motion with schematic paths and timing.
- In the ATP synthase scenes, only the c-ring and central stalk rotate. The rotor parts and their axes come from the same PDB structures as the motor bodies. [Structure of mitochondrial ATP synthase](https://pmc.ncbi.nlm.nih.gov/articles/PMC5111644/)
- The motor loops show kinesin’s alternating footfalls and myosin moving the thin filaments past the thick ones. [Molecular Motors](https://www.ncbi.nlm.nih.gov/books/NBK26888/)
- In the rod scene a transducin subunit moves toward PDE6 and the illustrated ion flow stops. The intermediate drop in cGMP is described in the scene text. [Phototransduction](https://www.ncbi.nlm.nih.gov/books/NBK10806/)

## Numbers

| What | Value | From |
|---|---|---|
| Large molecules in a bacterium | 275 g/L, 19 to 27 % of the volume | [McGuffee and Elcock 2010](https://doi.org/10.1371/journal.pcbi.1000694) |
| Proteins | about 3 million in a cubic micrometre | [BioNumbers](https://book.bionumbers.org/how-many-proteins-are-in-a-cell/) |
| EF-Tu | 60,000 to 90,000 per cell | [BioNumbers](https://book.bionumbers.org/what-are-the-most-abundant-proteins-in-a-cell/) |
| Ribosomes and transfer RNA | about 18,000 and 200,000 in a cubic micrometre | Our estimate, from RNA being 20 % of 300 g/L of dry mass ([BioNumbers](https://book.bionumbers.org/what-is-the-macromolecular-composition-of-the-cell/)) and the usual split of about 80 % ribosomal and 15 % transfer RNA |
| Large molecules in a cell like ours | about half what a bacterium holds; a seventh of the volume here | Worked out here from 150 to 300 pg of protein in a HeLa cell ([BioNumbers](https://bionumbers.hms.harvard.edu/bionumber.aspx?id=109385)) and a volume of about 2,400 µm³ ([Zhao and others 2008](https://bionumbers.hms.harvard.edu/bionumber.aspx?id=103725)) |
| A cell like ours, across | 10 to 20 µm; 2,400 µm³, give or take | [Zhao and others 2008](https://bionumbers.hms.harvard.edu/bionumber.aspx?id=103725) |
| Protein in the matrix of a mitochondrion | about 500 g/L, two fifths of the volume here; the same page gives 300 to 400 for E. coli and about 350 for a red blood cell | [BioNumbers 114208](https://bionumbers.hms.harvard.edu/bionumber.aspx?id=114208), from Srere 1980 |
| Pyruvate dehydrogenase in the matrix | about one core in the block drawn here | No source read: a rough number, from the complex being a few micromoles in a litre |
| Haemoglobin in a red blood cell | about 330 g/L, a third of the volume here | No source read: the usual figure for the haemoglobin in a cell |
| A red blood cell | about 8 µm across and 2 µm thick | No source read: from general knowledge |
| Width of E. coli, cut across | about 0.9 µm; the cut here is 880 nm wide | [Cell Biology by the Numbers](https://book.bionumbers.org/how-big-is-an-e-coli-cell-and-what-is-its-mass/) |
| The chromosome of E. coli | 4.6 million letters, 1.6 mm of thread in one molecule | [Verma and others 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6907758/) |
| Room the folded DNA takes | about 60 % of the cell, and 20 to 75 % over the literature; about half here | [Wu and others 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC7050463/), [Verma and others 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6907758/) |
| Ribosomes among the folded DNA | 10 to 15 % of them; 13 % here | [Bakshi and others 2012](https://doi.org/10.1111/j.1365-2958.2012.08081.x) |
| A small protein | about 100 µm²/s in water, 10 in a cell | [BioNumbers](https://book.bionumbers.org/what-are-the-time-scales-for-diffusion-in-cells/) |
| Membrane | about 4 nm thick | [BioNumbers](https://book.bionumbers.org/what-is-the-thickness-of-the-cell-membrane/) |
| Thylakoids: membrane 5.1 nm, lumen 10.8 nm, gap between sacs 3.2 nm, whole sac 21.1 nm | Measured in spinach | [Wietrzynski and others 2025](https://doi.org/10.7554/eLife.105496) |
| Photosystem II and cytochrome b6f in the stack | 1,415 and 446 in a square micrometre | [Wietrzynski and others 2025](https://doi.org/10.7554/eLife.105496) |
| Rubisco in the stroma | 4 mM of working places, so about 0.5 mM of the enzyme | [BioNumbers 105122](https://bionumbers.hms.harvard.edu/bionumber.aspx?id=105122) |
| Pumps on a bubble at a synapse | 1 for each | [BioNumbers 102774](https://bionumbers.hms.harvard.edu/bionumber.aspx?id=102774), from Takamori and others 2006 |
| The gap at a synapse | 20 to 30 nm between both cells | [Matsui and others 2024](https://doi.org/10.7554/eLife.98458) |
| Space between the two skins of a mitochondrion, and the necks of its folds | about 13 nm, and 25 to 30 nm wide | [Siegmund and others 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6137323/) |
| Width of a coronavirus | 89.8 nm across, give or take 13.7 | [Klein and others 2020](https://doi.org/10.1038/s41467-020-19619-7) |
| Spikes on a virion | about 20 to 40 in one count, about 48 in another; 23.6 nm apart, give or take 8.1 | [Klein and others 2020](https://doi.org/10.1038/s41467-020-19619-7), [Turoňová and others 2020](https://doi.org/10.1126/science.abd5223) |
| Bundles of the genome in a virion | 38, give or take 10, each about 14 nm | [Klein and others 2020](https://doi.org/10.1038/s41467-020-19619-7) |
| Membrane protein and envelope protein on a virion | about a thousand, and about twenty | No source read: rough numbers |
| Protein in the fluid of an airway | far less than in blood: lysozyme the most of it | No source read: rough numbers |
| From one thick thread of muscle to the next | 45 nm, in muscle of a mouse with every head holding on | [Wang and others 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8054911/) |
| Heads and tails of a thick thread | the same again after 43 nm: nine pairs of heads | PDB 8G4L and [Tamborrini and others 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10665186/) |
| Heads that pull at once | about a third | No source read: a rough choice |
| Motors in a hair of the airway | four outer and seven inner ones for every 96 nm of a double tube | [Walton and others 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10266980/) |
| Width of the ring of tubes | 93 nm from the middle of the hair to the middle of each whole tube | Worked out here: turned by a ninth, the grips of all motors in PDB 8J07 come to lie on the next tube, within 0.6 nm on average |
| From the tubes of a hair to its skin | about 7 nm beyond the motors | No source read: a rough choice |
| Head, neck and tail of phage T4 | as in the structures; the sheath is 94 nm long, and 42 nm once it has contracted | PDB 7VS5, 9MKB, 9X3P and 5IV7 |
| Legs of phage T4 | about 145 nm long and 4 nm wide, with a knee | [Granell and others 2017](https://doi.org/10.3390/v9070168) |
| Genome of phage T4, how fast it goes in, how many new ones come out and when, and the pressure in the head | as on the cards | No source read: from general knowledge |
| How the needle goes in | the plate opens first, the needle stops in the space between, and the inner skin bulges out to meet it | [Hu and others 2015](https://doi.org/10.1073/pnas.1501064112), the summary only |
| Discs of a rod | 14 nm of free space between two of them; rims that curve with a radius of 12 nm, held by three rows of pairs, one every 4.1 nm, the outer two at 63°; 25 nm to the skin of the cell; 920 bridges in a square micrometre | [Pöge and others 2021](https://doi.org/10.7554/eLife.72817), in mice |
| From one disc to the next | 32 nm | Worked out here from that gap and membranes 6.8 nm thick. The 4 to 5 nm inside of a disc are a rough choice |
| Rhodopsin, transducin, arrestin and gates in a rod | called rough on their cards | No source read: rough numbers |
| Edge of a clathrin cage | 19.3 to 20 nm from knot to knot | Measured here in PDB 3IYV |
| Bubble in a cage of sixty | 46 nm across the middle of its skin | Worked out here from the room that cage and adaptors leave |
| Clathrin cages from cells | many sizes; the bubble mostly lies off the middle | [Cheng and others 2007](https://doi.org/10.1016/j.jmb.2006.10.036), the summary only |
| Spiral of dynamin | 23.68° and 0.635 nm from one pair to the next | PDB 6DLU. That it turns to the right was worked out here: the other way its pairs would overlap |
| A spring of spectrin | 55 to 65 nm long at rest, hollow, two strands that wind to the right, 37 links in each and four to a turn | [Brown and others 2015](https://doi.org/10.1371/journal.pcbi.1004302) |
| The net of a red blood cell | springs of 46 nm, give or take 15, in cells of mice; many run side by side | [Nans and others 2011](https://doi.org/10.1016/j.bpj.2011.09.050), the summary only |
| Knots 72 nm apart, and all numbers of proteins in a red blood cell | called rough on their cards | No source read: rough numbers |
| Around the core of pyruvate dehydrogenase | on average 21 E1, 20 nm from the middle, and 4 E3, 19.3 nm from it; the whole is 40 to 60 nm wide | [Tomography in the hearts of pigs, 2025](https://doi.org/10.1038/s41467-025-56171-8) |
| The core of pyruvate dehydrogenase | 48 copies of E2 and 12 of E3-binding protein, in people | [Structure of the human complex, 2024](https://doi.org/10.1126/sciadv.adn4582) |
| The stops of the shuttle in fatty acid synthase | joining, water step and last change as they were caught; the two halves work each for itself | PDB 9MJ9, 8VG4 and 8VF7, [2025](https://doi.org/10.1038/s41586-025-08587-x) and [2025](https://doi.org/10.1038/s41586-025-08782-w) |
| The way of a protein into the proteasome | through the ring of motors, as it was caught, with the tag on the part that cuts it off | PDB 6MSE |
| Pieces that a proteasome makes | 3 to 25 amino acids, 7 to 8 on average, in yeast | [Study of enolase, 1998](https://doi.org/10.1073/pnas.95.21.12504), the summary only |
| Rods of fibrin in a pair of strands | half a rod apart, so that the pattern repeats every 22.5 nm; 13 nm from one pair to the next | [X-ray scattering of fibrin, 2020](https://doi.org/10.1039/d0sm00916d), the summary only |
| Where thrombin sits on fibrin | as it was caught on the middle piece, which fits the whole rod within 0.13 nm | Worked out here from PDB 2A45 and 3GHG |
| Albumin and antibodies in blood | about 360,000 and 40,000 in a cubic micrometre | No source read: from general knowledge |
| Ways, order and timing in the four films | made up, between the stops named above | Drawn here |
| Thick wall of a Gram-positive bacterium | 33 nm of wall over 22 nm of space with little in it, in Bacillus subtilis | [Matias and Beveridge 2005](https://doi.org/10.1111/j.1365-2958.2005.04535.x), the summary only |
| How the strands of a thick wall lie | dense inside, less than 7 nm from strand to strand; an open gel with large holes outside | [Pasquina-Lemonche and others 2020](https://doi.org/10.1038/s41586-020-2236-6), the summary only. The holes there are up to 60 nm wide, far wider than here |
| Thin wall of E. coli | 6.35 nm, give or take 0.53; the space between both membranes 21 nm | [BioNumbers 105385](https://bionumbers.hms.harvard.edu/bionumber.aspx?id=105385) and [105387](https://bionumbers.hms.harvard.edu/bionumber.aspx?id=105387), from Matias and others 2003 |
| Teichoic acids | tied to the wall, and needed for shape and division | [Brown and others 2013](https://doi.org/10.1146/annurev-micro-092412-155620), the summary only. Their number and length here are rough choices |
| What the Gram stain does | the outer membrane comes off E. coli in alcohol and the dye washes out; the wall of B. subtilis keeps it | [Beveridge and Davies 1983](https://doi.org/10.1128/jb.156.2.846-858.1983), the summary only |
| What fits through a porin | up to about 600 daltons, for OmpF | [Delcour 2009](https://pmc.ncbi.nlm.nih.gov/articles/PMC2696358/) |
| Ampicillin through a porin | about 237 in a second, with 10 µM on one side | [Ghai and others 2018](https://doi.org/10.1074/jbc.RA117.000705), the summary only |
| Vancomycin and Gram-negative bacteria | the outer membrane keeps it from its target | [Chang and others 2025](https://doi.org/10.1021/jacs.5c14268), the summary only |
| Daptomycin | makes membranes leak; used against Gram-positive bacteria | [Taylor and Palmer 2016](https://doi.org/10.1016/j.bmc.2016.05.052), the summary only |
| Linezolid | kept out by the outer membrane and by pumps | [Hu and others 2022](https://doi.org/10.1021/acs.jmedchem.2c01349), the summary only |
| Penicillin G and ampicillin | Gram-positive bacteria and Gram-negative round ones; ampicillin some more | StatPearls on [penicillin](https://www.ncbi.nlm.nih.gov/books/NBK554560/) and [ampicillin](https://www.ncbi.nlm.nih.gov/books/NBK519569/), the summaries only |
| Erythromycin and azithromycin | the outer membrane is an effective barrier, a little less so to azithromycin | [Vaara 1993](https://doi.org/10.1128/AAC.37.2.354), the summary only |
| Levofloxacin and tetracyclines | through porins or lipids; levofloxacin works on both sorts | [Fish and Chow 1997](https://doi.org/10.2165/00003088-199732020-00002), the summary only, and Delcour 2009. That doxycycline works on both is from general knowledge |
| Gentamicin | Gram-negative bacteria that breathe oxygen | [StatPearls](https://www.ncbi.nlm.nih.gov/books/NBK541105/), the summary only. That it is paired with a drug against the wall is from general knowledge |
| Aztreonam | very effective on Gram-negative bacteria that breathe oxygen, hardly on Gram-positive ones | [Sykes and Bonner 1985](https://doi.org/10.1016/0002-9343(85)90196-2), the summary only |
| Colistin and polymyxin B | Gram-positive bacteria lack the lipids that they stick to | [De Oliveira and others 2022](https://doi.org/10.3390/antibiotics11040449), the summary only, and Delcour 2009 |
| Antibiotics in a picture | dozens, where a patient’s blood would have a handful | Drawn so on purpose. The handful was worked out from about 20 mg of vancomycin in a litre, for which no source was read |
| The pump AcrAB-TolC | three proteins that reach through both membranes; three alike parts that take turns | [Wang and others 2017](https://doi.org/10.7554/eLife.24905) and [Eicher and others 2012](https://doi.org/10.1073/pnas.1114944109), the summaries only |
| Where minocycline is in the pump | laid on from PDB 4DX5, within 0.08 nm for the part of the pump that holds a drug | Worked out here |
| How far apart the membranes are around a pump | 28.8 nm from middle to middle | Measured here in PDB 5O66. Where the middle of each membrane lies was judged from which pieces of the chains cross it |
| Beta-lactamase TEM-1 | cuts penicillins and early cephalosporins; more than 170 variants | [Salverda and others 2010](https://doi.org/10.1111/j.1574-6976.2010.00222.x), the summary only |
| Fewer porins, less drug | mutants that lack OmpF take up less | [Delcour 2009](https://pmc.ncbi.nlm.nih.gov/articles/PMC2696358/) |
| Where tetracyclines sit | on the small half of the ribosome, where the next amino acid comes in | [Projan 2000](https://doi.org/10.1592/phco.20.14.219s.35046), the summary only |
| Wall builder of MRSA | PBP2a, which penicillins hardly stick to; ceftaroline does | [Lim and Strynadka 2002](https://doi.org/10.1038/nsb858) and [Jiao and others 2025](https://doi.org/10.1007/s10822-025-00584-6), the summaries only |
| Resistance to vancomycin in gut bacteria | the building blocks end in lactate, which it grips badly | [Arthur and others 1996](https://doi.org/10.1016/s0163-4453(96)80003-x), the summary only |
| A gene against colistin that is handed on | mcr-1, reported in 2015 | [Liu and others 2016](https://doi.org/10.1016/S1473-3099(15)00424-7), the title and summary only |
| Genes that move between bacteria | on small rings of DNA and other movable pieces | [Partridge and others 2018](https://doi.org/10.1128/CMR.00088-17), the summary only |
| Deaths from resistance | 1.14 million in 2021 because a drug did not work, and 4.71 million in which it played a part | [Global Burden of Disease 2024](https://doi.org/10.1016/S0140-6736(24)01867-1), the summary only |
| Clavulanic acid, linezolid and daptomycin, that no pump blocker is in use, how colistin is kept in reserve, and what each enzyme gets through in a second | as in the texts | No source read: from general knowledge |
| Pumps, porins and enzymes in “How bacteria resist” | two, one and a handful | Rough choices |
| Strands in a drop of vaccine | mostly two in each drop that has any, and 40 to 80 % of drops empty, in a much used mixture that is not the one of the vaccine | [Li and others 2022](https://doi.org/10.1038/s41467-022-33157-4), the summary only |
| Inside of such a drop | oil with strands wound up in it, and other fats mostly at the surface | [Yanez Arteta and others 2018](https://doi.org/10.1073/pnas.1720542115), the summary only |
| How much gets out of the bubble | 1 to 2 %, for short RNA in similar drops | [Gilleron and others 2013](https://doi.org/10.1038/nbt.2612), the summary only |
| The spike of the vaccine | the full spike with two building blocks swapped, about a fifth of them with one part up; message with a changed letter | [Vogel and others 2021](https://doi.org/10.1038/s41586-021-03275-y), the summary only, and PDB 7L7K |
| What the virus grips | ACE2, with the outer part of the spike on it | [Yan and others 2020](https://doi.org/10.1126/science.abb2762), the summary only, and PDB 6M17 |
| Antibodies after the vaccine | defence cells in lymph nodes that bind the spike for at least 12 weeks after the second dose; most of their antibodies bind the part that grips ACE2 | [Turner and others 2021](https://doi.org/10.1038/s41586-021-03738-2), the summary only |
| Lives saved in the first year | 14.4 million, or 19.8 million with deaths that were not reported as COVID-19 | [Watson and others 2022](https://doi.org/10.1016/S1473-3099(22)00320-6), a model, the summary only. It counts all vaccines against the virus, not only those with mRNA |
| How wide drops are, how long the message is, how new spikes travel, and what the changed letter is for | as in the texts | No source read: from general knowledge |
| How many spikes, receptors and antibodies there are in “How an mRNA vaccine works” | as drawn | Rough choices |
| Pieces of proteins on show | cut up in bubbles, put into MHC class II, and brought to the skin of dendritic and B cells | [Roche and Furuta 2015](https://doi.org/10.1038/nri3818) and [Bryant and others 2002](https://doi.org/10.1016/s0065-2776(02)80013-x), the summaries only |
| T cell receptor, holder and CD4 | caught together in PDB 3T0E, and laid onto the whole receptor in 6JXR | [Yin and others 2012](https://doi.org/10.1073/pnas.1118801109) and [Dong and others 2019](https://doi.org/10.1038/s41586-019-1537-0), the structures only |
| Between the skins of both cells | about 17 nm from middle to middle | Worked out here from both structures: the feet of the holder end 14 to 15 nm from the middle of the T cell’s membrane, and CD4 ends at that membrane without having been put there |
| Receptor of a B cell | an antibody with feet, and two chains that pass on the news | [Su and others 2022](https://doi.org/10.1126/science.abo3923), the structure only, PDB 7XQ8 |
| Help for B cells | helper T cells start them off, and are needed to pick the best and for memory | [Vinuesa and others 2016](https://doi.org/10.1146/annurev-immunol-041015-055605), the summary only |
| CD40 and its partner | PDB 3QD6 | [An and others 2011](https://doi.org/10.1074/jbc.M110.208215), the structure only |
| Antibodies from one plasma cell | some thousands in each second | [Lam and Bhattacharya 2018](https://doi.org/10.1016/j.it.2017.08.007), the summary only |
| How spikes reach B cells, the switch from IgM to IgG, how long memory lasts, how large the cells are, what happens without CD40, and HIV and CD4 | as in the texts | No source read: from general knowledge |
| How many receptors, holders and enzymes there are in “How your defence learns” | as drawn | Rough choices |
| Angle between branches at the edge of a crawling cell | 70°, give or take 7 | A tomography study of fibroblasts, from a search result; the paper was not opened. That the net is branched at all was argued about in 2010 |
| Thickness of that edge | 100 to 200 nm | From a search result on lamellipodia |
| Tubes at one side of a chromosome | about 9 in HeLa cells, 12.6 in RPE1, about 20 in kangaroo rat cells | [Kiewisz and others 2022](https://elifesciences.org/articles/75459v2), from a search result |
| How far apart the two seats are | 0.8 to 1 µm | [A review](https://pmc.ncbi.nlm.nih.gov/articles/PMC10692335/), from a search result |
| Ribosomes made in a minute | 3,750 in a HeLa cell, more than 2,000 in yeast | [BioNumbers 103187](https://bionumbers.hms.harvard.edu/bionumber.aspx?id=103187) and [110022](https://bionumbers.hms.harvard.edu/bionumber.aspx?id=110022), from search results |
| When the two halves are cut apart | in yeast often while the gene is still read; in our cells the order varies | [Study of site 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC4477673), from search results. That ours are mostly cut afterwards is from general knowledge |
| Tail motor | at least 11 pushers; 200 to 300 turns in a second; a hook of 55 nm and 120 to 130 pieces; up to 20,000 pieces in a tail | Several papers, from search results; none was opened |
| Pushers of a tail motor | five parts around two, which turn like a gear | [Santiveri and others 2020](https://www.biorxiv.org/content/10.1101/2020.05.15.096610.full.pdf), from a search result |
| Places where copying begins | 20,000 to 50,000 in a human cell | A review, from a search result; it was not opened |
| Two metres of DNA copied in about eight hours | as in the text | No source read: from general knowledge |
| Hole of perforin | 22 parts; 24.5 nm wide outside, 14.5 nm across the barrel, 11 nm at its narrowest | [Ivanova and others 2022](https://www.biorxiv.org/content/10.1101/2021.07.03.450947.full.pdf), from a search result. The entry holds one part; the axis was worked out here, and the ring has these widths within half a nanometre |
| How long such a hole stays open | mending begins within 20 s and is done within 80 s | [Lopez and others 2013](https://research.monash.edu/en/publications/perforin-forms-transient-pores-on-the-target-cell-plasma-membrane/), from the summary |
| Killer cell: receptor onto holder | PDB 1AO7 laid onto 6JXR, within 0.09 nm | Worked out here |
| Killer cell: how wide the ring of grips and the bags are, and how long a cell takes to die | as in the text | No source read: from general knowledge |
| How many of each there are in the six places from “The front edge” to “A killer cell” | as drawn | Rough choices |
| Polymerase, GroEL and others | called rough on their cards | No source found |

## Shapes

All come from the [Protein Data Bank](https://www.rcsb.org/). The entry is named on each card. `scripts/make-shapes.ts` groups the atoms into balls of about half a nanometre to two nanometres. The downloaded files are not kept. Membranes, DNA strands, the cell wall and the loose chains in the nuclear gate are built by the app from their known sizes.
