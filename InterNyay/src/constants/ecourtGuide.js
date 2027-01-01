export const ECOURT_GUIDE = {
  cnr: { title: 'Where to find the CNR number', steps: ['Open the case on the eCourts website, or look at a filing receipt or court order', 'Copy all 16 characters without spaces or dashes', 'Press Search case to see the status, hearing history and orders'] },
  party: { title: 'Searching by party name', steps: ['Choose the district and court complex where the case was filed', 'Type at least 3 letters of the petitioner or respondent name', 'Give the year the case was registered'] },
  caseNumber: { title: 'Searching by case number', steps: ['Choose the district and court complex', 'Pick the case type', 'Enter the case number and year'] },
  filingNumber: { title: 'Searching by filing number', steps: ['Choose the district and court complex', 'Enter the filing number', 'Enter the year of filing'] },
  advocate: { title: 'Searching by advocate', steps: ['Choose the district and court complex', 'Search by advocate name, bar code or the date of a case list', 'Pick pending or disposed cases'] },
  fir: { title: 'Searching by FIR number', steps: ['Choose the district and court complex', 'Pick the police station', 'Add the FIR number or year to narrow the results'] },
  act: { title: 'Searching by act', steps: ['Choose the district and court complex', 'Find the act and pick it from the list', 'Add a section to narrow the results'] },
  caseType: { title: 'Searching by case type', steps: ['Choose the district and court complex', 'Pick the case type', 'Enter the year'] },
  list: { title: 'Reading a cause list', steps: ['Choose the state, district and court complex', 'Pick the court or judge and the date', 'Press Show cause list, and type the CAPTCHA if the court website asks for one'] },
}

export const CNR_PARTS = [['DL', 'State'], ['ND', 'District'], ['02', 'Court'], ['004788', 'Number'], ['2015', 'Year']]
