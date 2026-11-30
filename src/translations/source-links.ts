export interface SourceLinkStrings {
  openFile: string;
  openAtPage: (page: number) => string;
  downloadFile: string;
  openFileLabel: (title: string) => string;
  openAtPageLabel: (title: string, page: number) => string;
  downloadFileLabel: (title: string) => string;
  unavailableTitle: string;
  unavailableBody: string;
  unavailableKept: string;
  unavailableClose: string;
  unavailableHome: string;
}

const EMPTY: SourceLinkStrings = {
  openFile: '',
  openAtPage: () => '',
  downloadFile: '',
  openFileLabel: () => '',
  openAtPageLabel: () => '',
  downloadFileLabel: () => '',
  unavailableTitle: '',
  unavailableBody: '',
  unavailableKept: '',
  unavailableClose: '',
  unavailableHome: '',
};

export function sourceLinkStrings(_language: string): SourceLinkStrings {
  return EMPTY;
}
