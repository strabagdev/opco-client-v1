import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it,vi} from "vitest";
import {AttendanceDaySection} from "./attendance-day-section";
vi.mock("react-native",async()=>import("react-native-web"));
it("closed informative history does not mount presentation or its reads",()=>{
 const mounted=vi.fn();function History(){mounted();return <div>History rows</div>;}
 const html=renderToStaticMarkup(<AttendanceDaySection onDemand compact={false} count={null} complete={false}><History/></AttendanceDaySection>);
 expect(html).toContain('aria-label="Ver historial"');expect(html).not.toContain("History rows");expect(mounted).not.toHaveBeenCalled();
});
it("open history has independent local update/close actions and honest snapshot text",()=>{
 const html=renderToStaticMarkup(<AttendanceDaySection onDemand open compact={false} count={2} complete={false} error="Read failed"><div>History rows</div></AttendanceDaySection>);
 expect(html).toContain('aria-label="Cerrar historial"');expect(html).toContain('aria-label="Actualizar historial"');expect(html).toContain("History rows");expect(html).toContain("Read failed");expect(html).toContain("estado local al abrir o actualizar");
});
it("operational calendar lists retain their immediate noncompact content",()=>{
 const html=renderToStaticMarkup(<AttendanceDaySection compact={false} count={1} complete><div>Required records</div></AttendanceDaySection>);
 expect(html).toContain("Required records");expect(html).not.toContain('aria-label="Ver historial"');
});
