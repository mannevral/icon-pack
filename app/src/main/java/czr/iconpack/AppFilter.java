package czr.iconpack;

import android.content.Context;
import android.content.res.XmlResourceParser;

import org.xmlpull.v1.XmlPullParser;
import org.xmlpull.v1.XmlPullParserException;

import java.io.IOException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Reads res/xml/appfilter.xml, the same file launchers read from the pack. */
final class AppFilter {

    /** Component strings in "package/class" form that have a dedicated icon. */
    final Set<String> components = new HashSet<>();
    /** Drawable names of the dedicated icons, in file order, without duplicates. */
    final List<String> drawables = new ArrayList<>();

    static AppFilter load(Context context) {
        AppFilter result = new AppFilter();
        Set<String> seen = new HashSet<>();
        try (XmlResourceParser p = context.getResources().getXml(R.xml.appfilter)) {
            int event = p.getEventType();
            while (event != XmlPullParser.END_DOCUMENT) {
                if (event == XmlPullParser.START_TAG && "item".equals(p.getName())) {
                    String component = p.getAttributeValue(null, "component");
                    String drawable = p.getAttributeValue(null, "drawable");
                    if (component != null && component.startsWith("ComponentInfo{")
                            && component.endsWith("}")) {
                        result.components.add(component.substring(14, component.length() - 1));
                    }
                    if (drawable != null && seen.add(drawable)) {
                        result.drawables.add(drawable);
                    }
                }
                event = p.next();
            }
        } catch (XmlPullParserException | IOException e) {
            throw new IllegalStateException("appfilter.xml is unreadable", e);
        }
        return result;
    }
}
