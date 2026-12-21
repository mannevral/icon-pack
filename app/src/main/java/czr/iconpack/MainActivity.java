package czr.iconpack;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.BaseAdapter;
import android.widget.GridView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

public class MainActivity extends Activity {
    private static final int PREVIEW_COLUMNS=5, CREATE_EXPORT=42;
    private AppFilter filter;
    private TextView coverageView;
    private Button copyButton, exportButton;
    private final List<MissingApp> uncovered=new ArrayList<>();
    private static final class MissingApp {
        final String pkg,activity,label;
        MissingApp(String p,String a,String l){pkg=p;activity=a;label=l;}
    }

    @Override protected void onCreate(Bundle state){
        super.onCreate(state);filter=AppFilter.load(this);
        if (isIconPickerIntent(getIntent())) { setContentView(buildIconPicker()); return; }
        int pad=dp(20);
        LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setPadding(pad,dp(32),pad,pad);
        root.addView(text(getString(R.string.app_name),24,true));root.addView(text(getString(R.string.palette_name),14,false));
        root.addView(spacer(20));root.addView(text(getString(R.string.preview_title),16,true));root.addView(buildPreview());root.addView(text("В паке: "+filter.drawables.size()+" иконок · "+filter.components.size()+" компонентов",12,false));
        root.addView(spacer(20));root.addView(text(getString(R.string.coverage_title),16,true));
        coverageView=text(getString(R.string.coverage_loading),14,false);root.addView(coverageView);
        root.addView(text(getString(R.string.uncovered_hint),12,false));
        copyButton=new Button(this);copyButton.setText(R.string.copy_uncovered);copyButton.setEnabled(false);copyButton.setOnClickListener(v->copyUncovered());root.addView(copyButton);
        exportButton=new Button(this);exportButton.setText("Экспорт иконок отсутствующих приложений");exportButton.setEnabled(false);exportButton.setOnClickListener(v->startExport());root.addView(exportButton);
        root.addView(spacer(20));root.addView(text(getString(R.string.apply_title),16,true));root.addView(text(getString(R.string.apply_text),14,false));
        ScrollView scroll=new ScrollView(this);scroll.addView(root);setContentView(scroll);new Thread(this::computeCoverage).start();
    }
    private View buildPreview(){
        LinearLayout grid=new LinearLayout(this);grid.setOrientation(LinearLayout.VERTICAL);LinearLayout row=null;
        int size=dp(56),count=Math.min(filter.drawables.size(),15);
        for(int i=0;i<count;i++){if(i%PREVIEW_COLUMNS==0){row=new LinearLayout(this);row.setOrientation(LinearLayout.HORIZONTAL);grid.addView(row);}
            int id=getResources().getIdentifier(filter.drawables.get(i),"drawable",getPackageName());if(id==0)continue;
            ImageView icon=new ImageView(this);icon.setImageResource(id);LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(size,size);
            lp.setMargins(dp(4),dp(4),dp(4),dp(4));icon.setLayoutParams(lp);row.addView(icon);}
        return grid;
    }
    private boolean isIconPickerIntent(Intent intent) {
        if (intent == null) return false;
        String action = intent.getAction();
        return "net.oneplus.launcher.icons.ACTION_PICK_ICON".equals(action)
                || "org.adw.launcher.icons.ACTION_PICK_ICON".equals(action)
                || "com.novalauncher.THEME".equals(action);
    }

    private View buildIconPicker() {
        int pad = dp(16);
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(pad, dp(24), pad, pad);
        content.addView(text("Выберите иконку", 22, true));
        content.addView(text("ČEZAR · " + filter.drawables.size() + " иконок", 13, false));

        GridView grid = new GridView(this);
        grid.setNumColumns(5);
        grid.setVerticalSpacing(dp(8));
        grid.setHorizontalSpacing(dp(4));
        grid.setStretchMode(GridView.STRETCH_COLUMN_WIDTH);
        grid.setAdapter(new BaseAdapter() {
            @Override public int getCount() { return filter.drawables.size(); }
            @Override public Object getItem(int position) { return filter.drawables.get(position); }
            @Override public long getItemId(int position) { return position; }
            @Override public View getView(int position, View recycled, android.view.ViewGroup parent) {
                ImageView image = recycled instanceof ImageView
                        ? (ImageView) recycled : new ImageView(MainActivity.this);
                String name = filter.drawables.get(position);
                int id = getResources().getIdentifier(name, "drawable", getPackageName());
                image.setImageResource(id);
                image.setScaleType(ImageView.ScaleType.FIT_CENTER);
                image.setPadding(dp(5), dp(5), dp(5), dp(5));
                image.setLayoutParams(new GridView.LayoutParams(
                        GridView.LayoutParams.MATCH_PARENT, dp(64)));
                return image;
            }
        });
        grid.setOnItemClickListener((parent, view, position, itemId) -> {
            String name = filter.drawables.get(position);
            int id = getResources().getIdentifier(name, "drawable", getPackageName());
            if (id != 0) returnSelectedIcon(name, id);
        });
        content.addView(grid, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f));
        return content;
    }

    private void returnSelectedIcon(String name, int drawableId) {
        try {
            int glyphId = getResources().getIdentifier("czr_glyph", "color", getPackageName());
            int tileId = getResources().getIdentifier("czr_tile", "color", getPackageName());
            int glyphColor = glyphId != 0 ? getColor(glyphId) : Color.BLACK;
            int tileColor = tileId != 0 ? getColor(tileId) : Color.WHITE;
            String foregroundName = name + "_foreground";
            int foregroundId = getResources().getIdentifier(foregroundName, "drawable", getPackageName());
            int renderId = foregroundId != 0 ? foregroundId : drawableId;
            Drawable foreground = getDrawable(renderId);
            if (foreground == null) throw new IllegalStateException("Drawable unavailable: " + name);
            foreground = foreground.mutate();
            foreground.setTint(glyphColor);

            int size = 192;
            Bitmap bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);
            canvas.drawColor(tileColor);
            int inset = size / 6;
            foreground.setBounds(inset, inset, size - inset, size - inset);
            foreground.draw(canvas);

            Intent result = new Intent();
            result.putExtra("icon", bitmap.copy(Bitmap.Config.ARGB_8888, false));
            result.putExtra(Intent.EXTRA_SHORTCUT_ICON_RESOURCE,
                    Intent.ShortcutIconResource.fromContext(this, drawableId));
            setResult(RESULT_OK, result);
            finish();
        } catch (Exception e) {
            Toast.makeText(this, "Не удалось передать иконку: " + e.getMessage(),
                    Toast.LENGTH_LONG).show();
            setResult(RESULT_CANCELED);
            finish();
        }
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (isIconPickerIntent(intent)) {
            setContentView(buildIconPicker());
        }
    }

    private void computeCoverage(){
        PackageManager pm=getPackageManager();Intent main=new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        List<ResolveInfo> apps=pm.queryIntentActivities(main,0);int total=0,covered=0;List<MissingApp> missing=new ArrayList<>();
        for(ResolveInfo ri:apps){String pkg=ri.activityInfo.packageName;if(pkg.equals(getPackageName()))continue;total++;
            String cls=ri.activityInfo.name;if(filter.components.contains(pkg+"/"+cls))covered++;
            else missing.add(new MissingApp(pkg,cls,String.valueOf(ri.loadLabel(pm))));}
        final int t=total,c=covered;runOnUiThread(()->{uncovered.clear();uncovered.addAll(missing);
            coverageView.setText(getString(R.string.coverage_fmt,t,c,t-c));copyButton.setEnabled(true);exportButton.setEnabled(true);});
    }
    private void copyUncovered(){
        if(uncovered.isEmpty()){Toast.makeText(this,R.string.nothing_to_copy,Toast.LENGTH_SHORT).show();return;}
        StringBuilder out=new StringBuilder();for(MissingApp a:uncovered)out.append("<!-- ").append(a.label.replace("--","—")).append(" -->\n")
            .append("<item component=\"ComponentInfo{").append(a.pkg).append("/").append(a.activity).append("}\" drawable=\"\" />\n");
        ClipboardManager cm=(ClipboardManager)getSystemService(Context.CLIPBOARD_SERVICE);cm.setPrimaryClip(ClipData.newPlainText("czr-uncovered",out.toString()));
        Toast.makeText(this,getString(R.string.copied,uncovered.size()),Toast.LENGTH_SHORT).show();
    }
    private void startExport(){
        if(uncovered.isEmpty()){Toast.makeText(this,"Все установленные приложения уже покрыты",Toast.LENGTH_SHORT).show();return;}
        Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("application/zip");
        i.putExtra(Intent.EXTRA_TITLE,"cezar-missing-icons.zip");startActivityForResult(i,CREATE_EXPORT);
    }
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){
        super.onActivityResult(requestCode,resultCode,data);if(requestCode!=CREATE_EXPORT||resultCode!=RESULT_OK||data==null||data.getData()==null)return;
        Uri uri=data.getData();List<MissingApp> snapshot=new ArrayList<>(uncovered);new Thread(()->writeExport(uri,snapshot)).start();
    }
    private void writeExport(Uri uri,List<MissingApp> apps){
        try(OutputStream raw=getContentResolver().openOutputStream(uri);ZipOutputStream zip=new ZipOutputStream(raw)){
            JSONArray manifest=new JSONArray();PackageManager pm=getPackageManager();
            for(int n=0;n<apps.size();n++){MissingApp a=apps.get(n);Bitmap bitmap=Bitmap.createBitmap(128,128,Bitmap.Config.ARGB_8888);
                Drawable icon;try{icon=pm.getActivityIcon(new ComponentName(a.pkg,a.activity));}catch(Exception e){icon=pm.getApplicationIcon(a.pkg);}
                icon.setBounds(0,0,128,128);icon.draw(new Canvas(bitmap));ByteArrayOutputStream png=new ByteArrayOutputStream();
                bitmap.compress(Bitmap.CompressFormat.PNG,100,png);bitmap.recycle();String file="icons/"+n+".png";
                zip.putNextEntry(new ZipEntry(file));zip.write(png.toByteArray());zip.closeEntry();
                JSONObject item=new JSONObject();item.put("package",a.pkg);item.put("activity",a.activity);item.put("label",a.label);item.put("icon",file);manifest.put(item);}
            zip.putNextEntry(new ZipEntry("manifest.json"));zip.write(manifest.toString(2).getBytes("UTF-8"));zip.closeEntry();zip.finish();
            runOnUiThread(()->Toast.makeText(this,"Экспортировано приложений: "+apps.size(),Toast.LENGTH_LONG).show());
        }catch(Exception e){runOnUiThread(()->Toast.makeText(this,"Ошибка экспорта: "+e.getMessage(),Toast.LENGTH_LONG).show());}
    }
    private TextView text(String value,int sp,boolean bold){TextView tv=new TextView(this);tv.setText(value);tv.setTextSize(TypedValue.COMPLEX_UNIT_SP,sp);
        tv.setGravity(Gravity.START);tv.setPadding(0,dp(4),0,dp(4));if(bold)tv.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);return tv;}
    private View spacer(int h){View v=new View(this);v.setLayoutParams(new LinearLayout.LayoutParams(1,dp(h)));return v;}
    private int dp(int v){return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP,v,getResources().getDisplayMetrics()));}
}
