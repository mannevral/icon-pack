package czr.iconpack;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Typeface;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.List;

/**
 * Pack front screen: icon preview, honest coverage numbers for this device and
 * apply instructions. Launchers discover the pack through the intent filters in
 * the manifest and read res/xml/appfilter.xml; this activity is only the UI.
 */
public class MainActivity extends Activity {

    private static final int PREVIEW_COLUMNS = 5;

    private AppFilter filter;
    private TextView coverageView;
    private Button copyButton;
    private final List<String> uncovered = new ArrayList<>();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        filter = AppFilter.load(this);

        int pad = dp(20);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(pad, dp(32), pad, pad);

        root.addView(text(getString(R.string.app_name), 24, true));
        root.addView(text(getString(R.string.palette_name), 14, false));

        root.addView(spacer(20));
        root.addView(text(getString(R.string.preview_title), 16, true));
        root.addView(buildPreview());

        root.addView(spacer(20));
        root.addView(text(getString(R.string.coverage_title), 16, true));
        coverageView = text(getString(R.string.coverage_loading), 14, false);
        root.addView(coverageView);
        root.addView(text(getString(R.string.uncovered_hint), 12, false));

        copyButton = new Button(this);
        copyButton.setText(R.string.copy_uncovered);
        copyButton.setEnabled(false);
        copyButton.setOnClickListener(v -> copyUncovered());
        root.addView(copyButton);

        root.addView(spacer(20));
        root.addView(text(getString(R.string.apply_title), 16, true));
        root.addView(text(getString(R.string.apply_text), 14, false));

        ScrollView scroll = new ScrollView(this);
        scroll.addView(root);
        setContentView(scroll);

        new Thread(this::computeCoverage).start();
    }

    private View buildPreview() {
        LinearLayout grid = new LinearLayout(this);
        grid.setOrientation(LinearLayout.VERTICAL);
        LinearLayout row = null;
        int size = dp(56);
        int count = Math.min(filter.drawables.size(), 15);
        for (int i = 0; i < count; i++) {
            if (i % PREVIEW_COLUMNS == 0) {
                row = new LinearLayout(this);
                row.setOrientation(LinearLayout.HORIZONTAL);
                grid.addView(row);
            }
            int id = getResources().getIdentifier(filter.drawables.get(i), "drawable", getPackageName());
            if (id == 0) {
                continue;
            }
            ImageView icon = new ImageView(this);
            icon.setImageResource(id);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(size, size);
            lp.setMargins(dp(4), dp(4), dp(4), dp(4));
            icon.setLayoutParams(lp);
            row.addView(icon);
        }
        return grid;
    }

    private void computeCoverage() {
        PackageManager pm = getPackageManager();
        Intent main = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        List<ResolveInfo> apps = pm.queryIntentActivities(main, 0);
        int total = 0;
        int exact = 0;
        int themed = 0;
        int uncoveredCount = 0;
        List<String> missing = new ArrayList<>();
        for (ResolveInfo ri : apps) {
            String pkg = ri.activityInfo.packageName;
            if (pkg.equals(getPackageName())) {
                continue;
            }
            total++;
            String component = pkg + "/" + ri.activityInfo.name;
            if (filter.components.contains(component)) {
                exact++;
            } else {
                if (filter.themedPackages.contains(pkg)) themed++;
                else uncoveredCount++;
                missing.add(component);
            }
        }
        final int fTotal = total;
        final int fExact = exact;
        final int fThemed = themed;
        final int fUncovered = uncoveredCount;
        runOnUiThread(() -> {
            uncovered.clear();
            uncovered.addAll(missing);
            coverageView.setText(getString(R.string.coverage_fmt, fTotal, fExact, fThemed, fUncovered));
            copyButton.setEnabled(true);
        });
    }

    private void copyUncovered() {
        if (uncovered.isEmpty()) {
            Toast.makeText(this, R.string.nothing_to_copy, Toast.LENGTH_SHORT).show();
            return;
        }
        ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
        cm.setPrimaryClip(ClipData.newPlainText("czr-uncovered", String.join("\n", uncovered)));
        Toast.makeText(this, getString(R.string.copied, uncovered.size()), Toast.LENGTH_SHORT).show();
    }

    private TextView text(String value, int sp, boolean bold) {
        TextView tv = new TextView(this);
        tv.setText(value);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        tv.setGravity(Gravity.START);
        tv.setPadding(0, dp(4), 0, dp(4));
        if (bold) {
            tv.setTypeface(Typeface.DEFAULT_BOLD);
        }
        return tv;
    }

    private View spacer(int heightDp) {
        View v = new View(this);
        v.setLayoutParams(new LinearLayout.LayoutParams(1, dp(heightDp)));
        return v;
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()));
    }
}
