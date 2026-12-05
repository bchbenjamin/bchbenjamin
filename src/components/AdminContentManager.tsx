"use client";
import {uploadMedia} from "@/lib/upload-media";

import { useCallback, useEffect, useState } from "react";

const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");
const resources = ["profile", "projects", "experience", "education", "skill-groups", "skills", "achievements"] as const;
type Resource = (typeof resources)[number];
type RecordItem = Record<string, unknown> & { id?: string };

const templates: Record<Resource, Record<string, unknown>> = {
  profile: { fullName: "", headline: "", summary: "", location: "", email: "", websiteUrl: "", githubUrl: "", linkedinUrl: "", profilePhotoId: null, published: false, publicFields: { "*": false }, customFields: {} },
  projects: { slug: "", name: "", tagline: "", summary: "", description: "", shortDescription: "", resumeDescription: "", role: "", status: "IN DEVELOPMENT", repositoryUrl: "", liveUrl: "", featured: false, published: false, resumeIncluded: true, sortOrder: 0, startedOn: null, completedOn: null, publicFields: { "*": false }, customFields: {} },
  experience: { roleTitle: "", organization: "", employmentType: "", location: "", description: "", startedOn: null, endedOn: null, isCurrent: false, published: false, resumeIncluded: true, sortOrder: 0, publicFields: { "*": false }, customFields: {} },
  education: { institution: "", qualification: "", fieldOfStudy: "", location: "", description: "", startedOn: null, endedOn: null, grade: "", published: false, resumeIncluded: true, sortOrder: 0, publicFields: { "*": false }, customFields: {} },
  "skill-groups": { name: "", description: "", published: false, sortOrder: 0, publicFields: { "*": false }, customFields: {} },
  skills: { groupId: "", name: "", proficiency: "", resumeIncluded: true, sortOrder: 0, publicFields: { "*": false }, customFields: {} },
  achievements: { category: "", title: "", detail: "", awardedOn: null, issuer: "", credentialUrl: "", published: false, resumeIncluded: true, sortOrder: 0, publicFields: { "*": false }, customFields: {} }
};

function camelKey(key: string) {
  return key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function camelRecord(record: RecordItem): RecordItem {
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [camelKey(key), value]));
}

async function csrfToken() {
  const response = await fetch(`${apiBase}/api/v1/csrf`, { credentials: "include" });
  if (!response.ok) throw new Error("Could not initialise a secure request.");
  return (await response.json() as { token: string }).token;
}

export default function AdminContentManager() {
  const [resource, setResource] = useState<Resource>("profile");
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [selected, setSelected] = useState<RecordItem | null>(null);
  const [editor, setEditor] = useState(JSON.stringify(templates.profile, null, 2));
  const [profilePhotos,setProfilePhotos]=useState<{id:string;original_filename:string;content_type:string;visibility:string}[]>([]);
  const [profilePhotoUpload,setProfilePhotoUpload]=useState<File|null>(null);
  const [attachments,setAttachments]=useState<File[]>([]);
  const [attachmentPath,setAttachmentPath]=useState("");
  const [attachmentCaption,setAttachmentCaption]=useState("");
  const [attachmentPublic,setAttachmentPublic]=useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Select a record or create a new one.");

  const load = useCallback(async (kind: Resource) => {
    setBusy(true);
    try {
      const response = await fetch(`${apiBase}/api/v1/admin/content/${kind}`, { credentials: "include", headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? "Your owner session is not authorised." : `Load failed (${response.status}).`);
      const rows = await response.json() as RecordItem[];
      setRecords(rows);
      setSelected(null);
      setEditor(JSON.stringify(templates[kind], null, 2));
      setMessage(`${rows.length} record${rows.length === 1 ? "" : "s"} loaded.`);
    } catch (error) {
      setRecords([]);
      setMessage(error instanceof Error ? error.message : "Could not load content.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) return load(resource); });
    return () => { active = false; };
  }, [load, resource]);

  useEffect(()=>{
    if(resource!=="profile")return;
    const controller=new AbortController();
    void fetch(apiBase+"/api/v1/admin/media",{credentials:"include",signal:controller.signal,cache:"no-store"}).then(r=>r.ok?r.json():[]).then((rows:typeof profilePhotos)=>setProfilePhotos(rows.filter(m=>["image/jpeg","image/png","image/webp","image/gif"].includes(m.content_type)&&m.visibility==="PUBLIC"))).catch(()=>{});
    return()=>controller.abort();
  },[resource]);

  function selectRecord(record: RecordItem) {
    setProfilePhotoUpload(null);
    setAttachments([]);setAttachmentPath("");setAttachmentCaption("");
    setSelected(record);
    setEditor(JSON.stringify(camelRecord(record), null, 2));
    setMessage("Editing selected record. Changes are not saved until you press Save.");
  }

  function newRecord() {
    setProfilePhotoUpload(null);
    setAttachments([]);setAttachmentPath("");setAttachmentCaption("");
    setSelected(null);
    setEditor(JSON.stringify(templates[resource], null, 2));
    setMessage("New draft. Complete the required fields, then save.");
  }

  async function save() {
    setBusy(true);
    try {
      const body = JSON.parse(editor) as Record<string, unknown>;
      const token = await csrfToken();
      const editing = Boolean(selected?.id);
      const response = await fetch(`${apiBase}/api/v1/admin/content/${resource}${editing ? `/${selected?.id}` : ""}`, {
        method: editing ? "PUT" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-XSRF-TOKEN": token },
        body: JSON.stringify(body)
      });
      if (!response.ok) throw new Error(`Save failed (${response.status}). Check required fields and your session.`);
      let saved = await response.json() as RecordItem;
      if(resource==="profile" && profilePhotoUpload){
        const form=new FormData();form.append("file",profilePhotoUpload);form.append("visibility","PRIVATE");form.append("followRecord","true");form.append("resourceType","profile");form.append("resourceId",String(saved.id??selected?.id));form.append("storagePath","Profile");form.append("caption","Profile photo");
        const uploaded=await uploadMedia(apiBase,form,token);
        if(!uploaded.ok)throw Error("Profile saved, but photo upload failed.");
        const media=await uploaded.json() as {id:string};
        const update=await fetch(apiBase+"/api/v1/admin/content/profile/"+String(saved.id??selected?.id),{method:"PUT",credentials:"include",headers:{"Content-Type":"application/json","X-XSRF-TOKEN":token},body:JSON.stringify({profilePhotoId:media.id,publicFields:{...((body.publicFields as Record<string,boolean>)??{}),profilePhotoId:((body.publicFields as Record<string,boolean>)?.profilePhotoId ?? true)}})});
        if(!update.ok)throw Error("Photo uploaded, but profile selection could not be saved.");
        saved=await update.json() as RecordItem;setProfilePhotoUpload(null);
      }
      const attachmentType = ({profile:"profile",projects:"project",experience:"experience",education:"education",achievements:"achievement"} as Partial<Record<Resource,string>>)[resource];
      const savedId = String(saved.id ?? selected?.id ?? "");
      if (attachments.length && attachmentType && savedId) {
        const failed:string[]=[];
        for (const file of attachments) {
          try {
            const form=new FormData();form.append("file",file);form.append("caption",attachmentCaption);form.append("storagePath",attachmentPath);form.append("visibility","PRIVATE");form.append("followRecord",String(attachmentPublic));form.append("resourceType",attachmentType);form.append("resourceId",savedId);
            const response=await uploadMedia(apiBase,form,token);
            if(!response.ok)failed.push(file.name);
          }catch{failed.push(file.name);}
        }
        setAttachments(attachments.filter(f=>failed.includes(f.name)));
        if(failed.length){setSelected(saved);setEditor(JSON.stringify(camelRecord(saved),null,2));setMessage("Record saved; upload failed for "+failed.join(", ")+". Retry Save to upload those files.");return;}
      }
      setAttachments([]);setAttachmentCaption("");setAttachmentPath("");
      await load(resource);
      setSelected(saved);
      setEditor(JSON.stringify(camelRecord(saved), null, 2));
      setMessage("Saved. Public attachments appear automatically in Gallery and File Manager.");
    } catch (error) {
      setMessage(error instanceof SyntaxError ? "The editor does not contain valid JSON." : error instanceof Error ? error.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!selected?.id || !window.confirm("Delete this record permanently?")) return;
    setBusy(true);
    try {
      const token = await csrfToken();
      const response = await fetch(`${apiBase}/api/v1/admin/content/${resource}/${selected.id}`, {
        method: "DELETE", credentials: "include", headers: { "X-XSRF-TOKEN": token }
      });
      if (!response.ok) throw new Error(`Delete failed (${response.status}).`);
      await load(resource);
      setMessage("Record deleted and audit event recorded.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Delete failed.");
    } finally {
      setBusy(false);
    }
  }

  let parsedEditor: Record<string, unknown> = {};
  try { parsedEditor = JSON.parse(editor) as Record<string, unknown>; } catch { /* Editor validation is shown after save. */ }
  const publicFields = (parsedEditor.publicFields && typeof parsedEditor.publicFields === "object" ? parsedEditor.publicFields : {}) as Record<string, boolean>;
  const customKeys = parsedEditor.customFields && typeof parsedEditor.customFields === "object" ? Object.keys(parsedEditor.customFields as Record<string, unknown>).map((key) => `customFields.${key}`) : [];
  const visibilityFields = [...Object.keys(parsedEditor).filter((key) => !["id", "createdAt", "updatedAt", "publicFields", "customFields", "published", "resumeIncluded", "sortOrder"].includes(key) && typeof parsedEditor[key] !== "object"), ...customKeys];

  function setProfileField(field:string,value:unknown){
    setEditor(JSON.stringify({...parsedEditor,[field]:value},null,2));
  }
  function setResumeIncluded(included: boolean) {
    try {
      const body = JSON.parse(editor) as Record<string, unknown>;
      setEditor(JSON.stringify({ ...body, resumeIncluded: included }, null, 2));
    } catch { setMessage("Fix the JSON before changing résumé inclusion."); }
  }

  function setFieldVisibility(field: string, visible: boolean) {
    try {
      const body = JSON.parse(editor) as Record<string, unknown>;
      const next = { ...((body.publicFields as Record<string, boolean> | undefined) ?? {}), [field]: visible };
      setEditor(JSON.stringify({ ...body, publicFields: next }, null, 2));
    } catch { setMessage("Fix the JSON before changing field visibility."); }
  }

  function addCustomField() {
    const key = window.prompt("Custom field key (for example: toolsUsed)");
    if (!key || !/^[a-zA-Z][a-zA-Z0-9_]{1,79}$/.test(key)) return;
    const value = window.prompt("Custom field value");
    if (value === null) return;
    try {
      const body = JSON.parse(editor) as Record<string, unknown>;
      const fields = (body.customFields && typeof body.customFields === "object" ? body.customFields : {}) as Record<string, unknown>;
      setEditor(JSON.stringify({ ...body, customFields: { ...fields, [key]: value }, publicFields: { ...((body.publicFields as Record<string, boolean> | undefined) ?? {}), [`customFields.${key}`]: false } }, null, 2));
    } catch { setMessage("Fix the JSON before adding a custom field."); }
  }

  return (
    <section className="admin-manager" aria-label="Portfolio content manager">
      <div className="admin-manager-head">
        <div><p className="eyebrow">CONTENT MANAGEMENT</p><h2>Portfolio records</h2></div>
        <label className="admin-resource-select">Collection
          <select value={resource} onChange={(event) => setResource(event.target.value as Resource)}>
            {resources.map((item) => <option key={item} value={item}>{item.replaceAll("-", " ")}</option>)}
          </select>
        </label>
      </div>
      <div className="admin-manager-grid">
        <div className="admin-record-list">
          <div className="admin-list-top"><span>{records.length} RECORDS</span><button type="button" onClick={newRecord}>+ New</button></div>
          {records.map((record) => <button className={`admin-record${selected?.id === record.id ? " is-selected" : ""}`} type="button" key={String(record.id)} onClick={() => selectRecord(record)}>
            <strong>{String(record.name ?? record.title ?? record.full_name ?? record.role_title ?? record.institution ?? record.category ?? "Untitled")}</strong>
            <span>{String(record.slug ?? record.organization ?? record.qualification ?? record.email ?? record.id ?? "Record")}</span>
          </button>)}
          {records.length === 0 && <p className="admin-empty">No records in this collection yet.</p>}
        </div>
        <div className="admin-editor">
          <div className="admin-list-top"><span>{selected?.id ? "EDIT RECORD" : "NEW RECORD"}</span><span>JSON</span></div>
          {resource==="profile"&&<fieldset className="field-visibility-panel"><legend>Public profile and link preview</legend><p>Name, About and profile photo are shared by the phone app and social link preview. They follow your publication and visibility settings.</p><label>Name<input value={String(parsedEditor.fullName??"")} onChange={e=>setProfileField("fullName",e.target.value)}/></label><label>Headline<input value={String(parsedEditor.headline??"")} onChange={e=>setProfileField("headline",e.target.value)}/></label><label>About<textarea rows={7} value={String(parsedEditor.summary??"")} onChange={e=>setProfileField("summary",e.target.value)}/></label><label>Profile photo<select value={String(parsedEditor.profilePhotoId??"")} onChange={e=>{setProfilePhotoUpload(null);setEditor(JSON.stringify({...parsedEditor,profilePhotoId:e.target.value||null,publicFields:{...publicFields,profilePhotoId:!!e.target.value}},null,2));}}><option value="">No photo</option>{Boolean(parsedEditor.profilePhotoId)&&!profilePhotos.some(p=>p.id===parsedEditor.profilePhotoId)&&<option value={String(parsedEditor.profilePhotoId)}>Current photo</option>}{profilePhotos.map(p=><option key={p.id} value={p.id}>{p.original_filename}</option>)}</select></label><label>Or upload a new profile photo<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>{setProfilePhotoUpload(e.target.files?.[0]??null);if(e.target.files?.[0])setFieldVisibility("profilePhotoId",true);}}/></label>{profilePhotoUpload&&<p>{profilePhotoUpload.name} will be uploaded when you save. It follows profile publication and is available in Gallery when public.</p>}<label><input type="checkbox" checked={publicFields.profilePhotoId??publicFields["*"]??false} onChange={e=>setFieldVisibility("profilePhotoId",e.target.checked)}/> Show selected photo on the public profile and link preview</label></fieldset>}
          <fieldset className="field-visibility-panel">
            <legend>Visual field editor</legend>
            <p>Edit the content that powers the Android apps. Private fields remain private unless explicitly published.</p>
            <div className="morphic-field-grid">
            {Object.entries(templates[resource]).filter(([key])=>!["publicFields","customFields","published","resumeIncluded","profilePhotoId"].includes(key)).map(([key,defaultValue])=>{
              const value=parsedEditor[key]??defaultValue;
              const label=key.replace(/([A-Z])/g," $1");
              const update=(v:unknown)=>setEditor(JSON.stringify({...parsedEditor,[key]:v},null,2));
              return <label key={key}><span>{label}</span>{typeof defaultValue==="boolean"?<input type="checkbox" checked={value===true} onChange={e=>update(e.target.checked)}/>:typeof defaultValue==="number"?<input type="number" value={Number(value)||0} onChange={e=>update(Number(e.target.value))}/>:["summary","description","shortDescription","resumeDescription","detail"].includes(key)?<textarea rows={4} value={String(value??"")} onChange={e=>update(e.target.value)}/>:<input type={key.endsWith("On")?"date":"text"} value={String(value??"")} onChange={e=>update(e.target.value|| (key.endsWith("On")?null:""))}/>}</label>;
            })}
            </div>
          </fieldset>
          <div className="morphic-record-preview"><small>Record preview · unsaved</small><h3>{String(parsedEditor.fullName||parsedEditor.name||parsedEditor.title||parsedEditor.roleTitle||parsedEditor.qualification||"Untitled")}</h3><p>{String(parsedEditor.headline||parsedEditor.tagline||parsedEditor.organization||parsedEditor.institution||"")}</p><p style={{whiteSpace:"pre-wrap"}}>{String(parsedEditor.summary||parsedEditor.description||parsedEditor.detail||"")}</p></div>
          <details><summary>Advanced JSON editor</summary><textarea aria-label="Content record JSON editor" spellCheck={false} value={editor} onChange={(event) => setEditor(event.target.value)} /></details>
          <label className="resume-inclusion-control"><input type="checkbox" checked={parsedEditor.published===true} onChange={e=>setEditor(JSON.stringify({...parsedEditor,published:e.target.checked},null,2))}/><span><strong>Publish record on website</strong><small>Attachments configured to follow this record appear and disappear with it.</small></span></label>
          <div className="field-visibility-panel">
            <div className="admin-list-top"><strong>Website visibility</strong><span>FIELD LEVEL</span></div>
            <p>Only checked fields are included in the public API. Unchecked values stay in the private database.</p>
            <div className="field-visibility-grid">{visibilityFields.map((field) => <label key={field}><input type="checkbox" checked={publicFields[field] ?? publicFields["*"] ?? false} onChange={(event) => setFieldVisibility(field, event.target.checked)} /><span>{field.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}</span></label>)}</div>
            <button type="button" className="text-link" onClick={addCustomField}>＋ Add a custom parameter</button>
          </div>
          {resource !== "profile" && resource !== "skill-groups" && <label className="resume-inclusion-control"><input type="checkbox" checked={parsedEditor.resumeIncluded !== false} onChange={(event) => setResumeIncluded(event.target.checked)} /><span><strong>Include in generated résumé</strong><small>Separate from website visibility. Private records can still be included in your résumé.</small></span></label>}
          {["profile","projects","experience","education","achievements"].includes(resource)&&<fieldset className="field-visibility-panel"><legend>Record attachments</legend><p>Attach photos, videos or PDFs to this record. Public images and videos appear automatically in Gallery with the record description unless you enter a caption. All public files appear in File Manager.</p><label>Files<input type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,application/pdf" onChange={e=>setAttachments(Array.from(e.target.files??[]))}/></label>{attachments.length>0&&<p>{attachments.map(f=>f.name).join(", ")}</p>}<label>Folder inside Portfolio<input value={attachmentPath} onChange={e=>setAttachmentPath(e.target.value)} placeholder="e.g. Certificates/2026/NPTEL (blank = automatic)"/></label><label>Caption override (optional)<textarea rows={3} value={attachmentCaption} onChange={e=>setAttachmentCaption(e.target.value)}/></label><label><input type="checkbox" checked={attachmentPublic} onChange={e=>setAttachmentPublic(e.target.checked)}/> Automatically publish attachments with this record (including future publication)</label></fieldset>}
          <div className="admin-editor-actions">
            <button className="button button-primary" type="button" disabled={busy} onClick={() => void save()}>{busy ? "Working…" : "Save record"}</button>
            <button className="button button-quiet" type="button" disabled={busy || !selected?.id} onClick={() => void remove()}>Delete</button>
          </div>
          <p className="admin-message" role="status">{message}</p>
        </div>
      </div>
    </section>
  );
}
