/** downloads a file made in the browser */
export function saveFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  // Safari needs the URL a moment longer than the click
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
