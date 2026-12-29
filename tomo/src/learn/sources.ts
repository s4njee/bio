export interface Source {
  readonly what: string;
  readonly from: string;
  readonly url: string;
}

const BOOK = 'https://openstax.org/books/anatomy-and-physiology-2e/pages';

export const SOURCES: readonly Source[] = [
  {
    what: 'The scan and its outlines',
    from: 'Wasserthal, TotalSegmentator dataset 2.0.1, small version',
    url: 'https://zenodo.org/records/10047263',
  },
  {
    what: 'What the collection was made for',
    from: 'Wasserthal and others, TotalSegmentator, 2022',
    url: 'https://arxiv.org/abs/2208.05868',
  },
  {
    what: 'Hounsfield units',
    from: 'Wikipedia, Hounsfield scale',
    url: 'https://en.wikipedia.org/wiki/Hounsfield_scale',
  },
  {
    what: 'The spine',
    from: 'OpenStax, Anatomy and Physiology, section 7.3',
    url: `${BOOK}/7-3-the-vertebral-column`,
  },
  {
    what: 'The ribs',
    from: 'OpenStax, section 7.4',
    url: `${BOOK}/7-4-the-thoracic-cage`,
  },
  { what: 'The heart', from: 'OpenStax, section 19.1', url: `${BOOK}/19-1-heart-anatomy` },
  { what: 'The lungs', from: 'OpenStax, section 22.2', url: `${BOOK}/22-2-the-lungs` },
  {
    what: 'The windpipe',
    from: 'OpenStax, section 22.1',
    url: `${BOOK}/22-1-organs-and-structures-of-the-respiratory-system`,
  },
  {
    what: 'The bowel',
    from: 'OpenStax, section 23.5',
    url: `${BOOK}/23-5-the-small-and-large-intestines`,
  },
  {
    what: 'Liver and pancreas',
    from: 'OpenStax, section 23.6',
    url: `${BOOK}/23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder`,
  },
  {
    what: 'How the liver grows back',
    from: 'Wikipedia, Liver regeneration',
    url: 'https://en.wikipedia.org/wiki/Liver_regeneration',
  },
  {
    what: 'The kidneys',
    from: 'OpenStax, section 25.5',
    url: `${BOOK}/25-5-physiology-of-urine-formation`,
  },
  {
    what: 'The thyroid',
    from: 'OpenStax, section 17.4',
    url: `${BOOK}/17-4-the-thyroid-gland`,
  },
  {
    what: 'The adrenal glands',
    from: 'OpenStax, section 17.6',
    url: `${BOOK}/17-6-the-adrenal-glands`,
  },
  {
    what: 'The spinal cord',
    from: 'Wikipedia, Spinal cord',
    url: 'https://en.wikipedia.org/wiki/Spinal_cord',
  },
  {
    what: 'The nerve cells of the brain',
    from: 'Wikipedia, Human brain',
    url: 'https://en.wikipedia.org/wiki/Human_brain',
  },
];

const WIKI = 'https://en.wikipedia.org/wiki';

export const BRAIN_SOURCES: readonly Source[] = [
  {
    what: 'The scan',
    from: 'Edlow and others, 7 Tesla MRI of the ex vivo human brain at 100 micron resolution, 2019',
    url: 'https://openneuro.org/datasets/ds002179',
  },
  {
    what: 'The map with the names',
    from: 'FreeSurfer labels of the standard brain, from TemplateFlow',
    url: 'https://www.templateflow.org/',
  },
  {
    what: 'The nerve fibres',
    from: 'Chauvel and others, Ginkgo Chauvel’s deep white matter atlas of the human brain, 2022',
    url: 'https://zenodo.org/records/7308510',
  },
  {
    what: 'The lobes, the deep parts and the stem',
    from: 'OpenStax, section 13.2',
    url: `${BOOK}/13-2-the-central-nervous-system`,
  },
  {
    what: 'The ventricles and their liquid',
    from: 'OpenStax, section 13.3',
    url: `${BOOK}/13-3-circulation-and-the-central-nervous-system`,
  },
  ...(
    [
      ['The cortex', 'Cerebral cortex', 'Cerebral_cortex'],
      ['The cerebellum', 'Cerebellum', 'Cerebellum'],
      ['The bridge between the halves', 'Corpus callosum', 'Corpus_callosum'],
      ['The insula', 'Insular cortex', 'Insular_cortex'],
      ['The belt', 'Cingulate cortex', 'Cingulate_cortex'],
      ['The hippocampus and its gate', 'Entorhinal cortex', 'Entorhinal_cortex'],
      ['The striatum', 'Striatum', 'Striatum'],
      ['The pallidum', 'Globus pallidus', 'Globus_pallidus'],
      ['The movement path', 'Corticospinal tract', 'Corticospinal_tract'],
      ['The speech arc', 'Arcuate fasciculus', 'Arcuate_fasciculus'],
      ['The belt fibres', 'Cingulum', 'Cingulum_(brain)'],
      ['The fornix', 'Fornix', 'Fornix_(neuroanatomy)'],
      ['The seeing path', 'Optic radiation', 'Optic_radiation'],
      ['The hook', 'Uncinate fasciculus', 'Uncinate_fasciculus'],
      ['How fibres are found', 'Tractography', 'Tractography'],
      ['MRI', 'Magnetic resonance imaging', 'Magnetic_resonance_imaging'],
    ] as const
  ).map(([what, name, page]) => ({ what, from: `Wikipedia, ${name}`, url: `${WIKI}/${page}` })),
];

export const PERSON_SOURCES: readonly Source[] = [
  {
    what: 'The scan',
    from: 'EDDEN, OpenNeuro dataset ds004666',
    url: 'https://openneuro.org/datasets/ds004666',
  },
  {
    what: 'What it was made for',
    from: 'Manzano-Patron and others, Denoising diffusion MRI, Imaging Neuroscience, 2024',
    url: 'https://doi.org/10.1162/imag_a_00060',
  },
  {
    what: 'The program that found directions and paths',
    from: 'DIPY',
    url: 'https://dipy.org/',
  },
  ...(
    [
      [
        'How water shows the fibres',
        'Diffusion MRI',
        'Diffusion-weighted_magnetic_resonance_imaging',
      ],
      ['How paths are found', 'Tractography', 'Tractography'],
      ['The bridge fibres', 'Corpus callosum', 'Corpus_callosum'],
      ['The movement path', 'Corticospinal tract', 'Corticospinal_tract'],
      ['The arch', 'Fornix', 'Fornix_(neuroanatomy)'],
      ['The hook', 'Uncinate fasciculus', 'Uncinate_fasciculus'],
      ['The small bridge', 'Anterior commissure', 'Anterior_commissure'],
    ] as const
  ).map(([what, name, page]) => ({ what, from: `Wikipedia, ${name}`, url: `${WIKI}/${page}` })),
];

export const HEART_SOURCES: readonly Source[] = [
  {
    what: 'The scan',
    from: 'Sunnybrook Cardiac Data, person SCD0004501, Cardiac Atlas Project',
    url: 'https://www.cardiacatlas.org/sunnybrook-cardiac-data/',
  },
  {
    what: 'What the collection was made for',
    from: 'Radau and others, Evaluation Framework for Algorithms Segmenting Short Axis Cardiac MRI, The MIDAS Journal',
    url: 'http://hdl.handle.net/10380/3070',
  },
  {
    what: 'The rooms, the walls and the arteries',
    from: 'OpenStax, Anatomy and Physiology, section 19.1',
    url: `${BOOK}/19-1-heart-anatomy`,
  },
  {
    what: 'How a beat goes, and the sounds',
    from: 'OpenStax, section 19.3',
    url: `${BOOK}/19-3-cardiac-cycle`,
  },
  {
    what: 'How much leaves with each beat',
    from: 'OpenStax, section 19.4',
    url: `${BOOK}/19-4-cardiac-physiology`,
  },
  {
    what: 'The way of the blood',
    from: 'National Heart, Lung, and Blood Institute',
    url: 'https://www.nhlbi.nih.gov/health/heart/blood-flow',
  },
];

export const SPINE_SOURCES: readonly Source[] = [
  {
    what: 'The scan and its outlines',
    from: 'SPIDER, Zenodo record 10159290, patient 5',
    url: 'https://zenodo.org/records/10159290',
  },
  {
    what: 'How the outlines were made',
    from: 'van der Graaf and others, Lumbar spine segmentation in MR images, Scientific Data, 2024',
    url: 'https://doi.org/10.1038/s41597-024-03090-w',
  },
  {
    what: 'Vertebrae, their projections and the discs',
    from: 'OpenStax, Anatomy and Physiology, section 7.3',
    url: `${BOOK}/7-3-the-vertebral-column`,
  },
  ...(
    [
      ['The joints between arches', 'Facet joint', 'Facet_joint'],
      ['The end of the cord', 'Conus medullaris', 'Conus_medullaris'],
      ['The nerve roots below it', 'Cauda equina', 'Cauda_equina'],
      ['The needle for the liquid', 'Lumbar puncture', 'Lumbar_puncture'],
    ] as const
  ).map(([what, name, page]) => ({ what, from: `Wikipedia, ${name}`, url: `${WIKI}/${page}` })),
];

export const ROOT_SOURCES: readonly Source[] = [
  {
    what: 'The scans and the points along the roots',
    from: 'Fudan University, lumbosacral MRI, Figshare collection 7372564, volunteer 4',
    url: 'https://doi.org/10.6084/m9.figshare.c.7372564',
  },
  {
    what: 'How they were made',
    from: 'Liu and others, An open-access lumbosacral spine MRI dataset, Scientific Data, 2024',
    url: 'https://doi.org/10.1038/s41597-024-03919-4',
  },
  {
    what: 'Roots, knots and nerves',
    from: 'OpenStax, Anatomy and Physiology, section 13.4',
    url: `${BOOK}/13-4-the-peripheral-nervous-system`,
  },
  ...(
    [
      ['Which root feels which skin', 'Dermatome', 'Dermatome_(anatomy)'],
      ['Which root moves which muscle', 'Myotome', 'Myotome'],
      ['The horse’s tail', 'Cauda equina', 'Cauda_equina'],
      ['The knee-jerk', 'Patellar reflex', 'Patellar_reflex'],
      ['The large nerve of the leg', 'Sciatic nerve', 'Sciatic_nerve'],
    ] as const
  ).map(([what, name, page]) => ({ what, from: `Wikipedia, ${name}`, url: `${WIKI}/${page}` })),
];

export const AIRWAY_SOURCES: readonly Source[] = [
  {
    what: 'The scans and the outlines of airways and lungs',
    from: 'AeroPath, Zenodo record 10069289, persons 4 and 19',
    url: 'https://zenodo.org/records/10069289',
  },
  {
    what: 'Who was scanned, and how the outlines were made',
    from: 'Støverud and others, AeroPath, 2023',
    url: 'https://arxiv.org/abs/2311.01138',
  },
  {
    what: 'The airways and the air sacs',
    from: 'OpenStax, Anatomy and Physiology, section 22.1',
    url: `${BOOK}/22-1-organs-and-structures-of-the-respiratory-system`,
  },
  {
    what: 'The lobes of the lungs',
    from: 'OpenStax, section 22.2',
    url: `${BOOK}/22-2-the-lungs`,
  },
  ...(
    [
      ['How the branches are counted', 'Bronchus', 'Bronchus'],
      ['Why a lung turns grey on a scan', 'Pulmonary infiltrate', 'Pulmonary_infiltrate'],
      ['Liquid beside a lung', 'Pleural effusion', 'Pleural_effusion'],
    ] as const
  ).map(([what, name, page]) => ({ what, from: `Wikipedia, ${name}`, url: `${WIKI}/${page}` })),
];

export const ARTERY_SOURCES: readonly Source[] = [
  {
    what: 'The scans',
    from: 'OpenNeuro, dataset ds003563',
    url: 'https://openneuro.org/datasets/ds003563',
  },
  {
    what: 'Who was scanned, and how',
    from: 'Lüsebrink and others, Comprehensive ultrahigh resolution whole brain in vivo MRI dataset as a human phantom, Scientific Data, 2021',
    url: 'https://doi.org/10.1038/s41597-021-00923-w',
  },
  {
    what: 'The arteries of the brain',
    from: 'OpenStax, Anatomy and Physiology, section 20.5',
    url: `${BOOK}/20-5-circulatory-pathways`,
  },
  ...(
    [
      ['The ring at the base', 'Circle of Willis', 'Circle_of_Willis'],
      ['The middle pair', 'Middle cerebral artery', 'Middle_cerebral_artery'],
      ['The front pair', 'Anterior cerebral artery', 'Anterior_cerebral_artery'],
      ['The rear pair', 'Posterior cerebral artery', 'Posterior_cerebral_artery'],
      ['The piercing arteries', 'Lenticulostriate arteries', 'Lenticulostriate_arteries'],
      [
        'Why fresh blood shines',
        'Magnetic resonance angiography',
        'Magnetic_resonance_angiography',
      ],
      ['How much blood the brain gets', 'Cerebral circulation', 'Cerebral_circulation'],
    ] as const
  ).map(([what, name, page]) => ({ what, from: `Wikipedia, ${name}`, url: `${WIKI}/${page}` })),
];
