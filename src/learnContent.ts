export interface LearnStep {
  title: string;
  body: string;
}

export interface LearnFirstContent {
  summary: string;
  steps: LearnStep[];
  glossaryLinkLabel: string;
  glossaryHref: string;
}

export const LEARN_FIRST_CONTENT: LearnFirstContent = {
  summary: 'New to this? How your cells build a protein (1 minute read)',
  steps: [
    {
      title: 'DNA holds the recipe.',
      body: 'DNA is a long molecule inside your cells, written with four letters called bases: A, C, G and T. A gene is a stretch of DNA, and many genes hold the instructions for one protein.',
    },
    {
      title: 'Transcription copies the recipe.',
      body: 'In cells like yours, this happens in the nucleus. The cell copies the gene into a messenger molecule called mRNA. mRNA uses U (uracil) where DNA has T.',
    },
    {
      title: 'Translation reads the copy.',
      body: 'Out in the cell, a ribosome reads the mRNA three letters at a time. Each group of three is a codon. AUG is the start codon, and it also codes for methionine (Met). UAA, UAG and UGA are stop codons.',
    },
    {
      title: 'Amino acids build the protein.',
      body: 'Most codons stand for one of 20 common amino acids. The ribosome links them into a chain, and the chain folds into a shape that lets the protein do its job, like hemoglobin carrying oxygen in your blood.',
    },
    {
      title: 'One letter can matter.',
      body: 'There are 64 codons but only 20 amino acids, so some letter changes make no difference. Others do. In the beta-globin gene, one change turns GAG into GTG, so the protein gets valine (Val) instead of glutamic acid (Glu). People with this change in both copies of the gene have sickle cell disease: their hemoglobin sticks together into long fibers when oxygen is low, and red blood cells bend into a sickle shape. Try it below with the beta-globin example.',
    },
  ],
  glossaryLinkLabel: 'Look up more words in the Glossary',
  glossaryHref: '#glossary',
};

export interface WatchAnimationLink {
  title: string;
  url: string;
  sourceAndLength: string;
  description: string;
}

export interface WatchItHappenContent {
  summary: string;
  intro: string;
  links: WatchAnimationLink[];
}

export const WATCH_IT_HAPPEN_CONTENT: WatchItHappenContent = {
  summary: 'Watch it happen: free animations (opens other websites)',
  intro:
    "Short videos and an activity from trusted science education sites. They open in a new tab, so you won't lose your place in the lab. Some school networks may block them.",
  links: [
    {
      title: 'Transcription (Basic)',
      url: 'https://dnalc.cshl.edu/resources/3d/12-transcription-basic.html',
      sourceAndLength: 'CSHL DNA Learning Center · 1 min 52 sec',
      description: 'Watch a gene get copied from DNA into mRNA.',
    },
    {
      title: 'Translation (Basic)',
      url: 'https://dnalc.cshl.edu/resources/3d/15-translation-basic.html',
      sourceAndLength: 'CSHL DNA Learning Center · 2 min 4 sec',
      description: 'Watch a ribosome read mRNA and build a protein.',
    },
    {
      title: 'Basepairing',
      url: 'https://dnalc.cshl.edu/resources/3d/25-basepairing.html',
      sourceAndLength: 'CSHL DNA Learning Center',
      description: 'See how A pairs with T and G pairs with C.',
    },
    {
      title: 'Sickle Cell',
      url: 'https://dnalc.cshl.edu/resources/3d/17-sickle-cell.html',
      sourceAndLength: 'CSHL DNA Learning Center · 1 min 30 sec',
      description: 'See how one letter change makes hemoglobin form long fibers.',
    },
    {
      title: 'Transcribe and Translate a Gene',
      url: 'https://learn.genetics.utah.edu/content/basics/transcribe',
      sourceAndLength: 'University of Utah, Learn.Genetics · interactive',
      description: 'Do the steps yourself. May not work well in Firefox.',
    },
  ],
};
