import {useRef,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {UploadCloud,File,ArrowRight,X} from 'lucide-react';
import {classifyFile,prepareFile,suggestedTools,clearPendingFile} from '../../lib/pendingFile';

export default function SmartUpload() {
  const navigate=useNavigate();
  const picker=useRef<HTMLInputElement>(null);
  const [file,setFile]=useState<File|null>(null);
  const [error,setError]=useState('');
  const [drag,setDrag]=useState(false);
  const choose=(value:File|undefined)=>{
    setError('');
    clearPendingFile();
    if(!value)return;
    if(value.size===0||value.size>50*1024*1024){
      setFile(null);
      setError('Choose a non-empty file up to 50 MB.');
      return;
    }
    if(/\.(exe|bat|cmd|sh|com|vbs|msi|scr|js)$/i.test(value.name)){
      setFile(null);setError('Executable files are not supported.');return;
    }
    setFile(value);
  };
  const clear=()=>{setFile(null);setError('');clearPendingFile();if(picker.current)picker.current.value='';};
  const tools=file?suggestedTools(file):[];
  return <section aria-labelledby="smart-upload-title" className="mx-auto max-w-4xl px-4 pb-10">
    <div className="rounded-2xl border border-border-base bg-bg-surface shadow-small p-5 md:p-7 text-center">
      <h2 id="smart-upload-title" className="font-extrabold text-xl md:text-2xl">Start with your file</h2>
      <p className="mt-2 text-text-secondary text-sm">Choose a file and see compatible tools. No second upload is needed.</p>
      <div onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)}
        onDrop={e=>{e.preventDefault();setDrag(false);choose(e.dataTransfer.files[0]);}}
        className={`rounded-xl border-2 border-dashed p-5 md:p-7 mt-5 ${drag?'border-primary bg-primary/5':'border-border-base'}`}>
        <input type="file" ref={picker} className="hidden" aria-label="Select a file"
          onChange={e=>{choose(e.target.files?.[0]);e.target.value='';}} />
        <UploadCloud className="mx-auto h-10 w-10 text-primary" aria-hidden="true" />
        <button onClick={()=>picker.current?.click()} type="button" className="mt-4 bg-primary text-white font-bold px-8 py-3 rounded-lg focus-visible:ring-4 focus-visible:ring-primary/30">
          Choose a file
        </button>
        <p className="mt-2 text-xs text-text-secondary">or drag it here • Up to 50 MB</p>
      </div>
      <p role="alert" className="text-danger text-sm mt-2">{error}</p>
      {file && <>
        <div className="flex items-center gap-3 text-left p-3 mt-3 border rounded-lg">
          <File className="h-5 w-5 text-primary shrink-0" aria-hidden="true"/>
          <div className="min-w-0 flex-1"><p className="font-bold break-all">{file.name}</p>
            <p className="text-xs text-text-secondary">{classifyFile(file).toUpperCase()} • {(file.size/1024).toFixed(1)} KB</p></div>
          <button onClick={clear} aria-label="Remove selected file" className="p-2"><X aria-hidden="true"/></button>
        </div>
        <h3 className="mt-5 font-bold text-left" role="status">Choose what you want to do</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 text-left">
          {tools.map(tool=><button type="button" key={tool.id} onClick={()=>{prepareFile(file,tool.id);navigate(tool.slug);}}
            className="p-3 rounded-lg border border-border-base hover:border-primary focus-visible:ring-2 focus-visible:ring-primary flex items-center text-left gap-2">
            <span className="flex-1"><span className="font-semibold block">{tool.name}</span>
            <span className="block text-xs text-text-secondary">{tool.description}</span></span><ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true"/>
          </button>)}
        </div>
        <p className="text-xs text-text-secondary mt-3">The file is handed to the chosen tool in this tab's memory. It is not stored in browser history or sent to a server by this picker.</p>
      </>}
    </div>
  </section>;
}
